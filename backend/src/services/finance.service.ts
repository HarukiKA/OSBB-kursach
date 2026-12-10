import { prisma } from '../config/prisma';
import { ChargeMethod } from '../generated/prisma/enums';
import { PublicUser } from './auth.service';
import { writeAuditLog } from './audit.service';
import {
  apartmentLabel,
  createHttpError,
  formatDateOnly,
  parsePositiveInt,
  round2,
} from '../utils/http';

const getBalanceMap = async (apartmentIds?: number[]): Promise<Map<number, number>> => {
  const whereFilter = apartmentIds ? { apartmentId: { in: apartmentIds } } : undefined;

  const [chargeSums, paymentSums] = await Promise.all([
    prisma.charge.groupBy({
      by: ['apartmentId'],
      where: whereFilter,
      _sum: { amount: true },
    }),
    prisma.payment.groupBy({
      by: ['apartmentId'],
      where: whereFilter,
      _sum: { amount: true },
    }),
  ]);

  const map = new Map<number, number>();
  for (const row of paymentSums) {
    map.set(row.apartmentId, Number(row._sum.amount ?? 0));
  }
  for (const row of chargeSums) {
    const paid = map.get(row.apartmentId) ?? 0;
    map.set(row.apartmentId, round2(paid - Number(row._sum.amount ?? 0)));
  }
  return map;
};

export const listChargeTypes = async () => {
  const types = await prisma.chargeType.findMany({
    orderBy: { id: 'asc' },
  });

  return types.map((t) => ({
    id: t.id,
    name: t.name,
    method: t.method,
    rate: Number(t.rate),
  }));
};

export const listMyApartments = async (userId: number) => {
  const apartments = await prisma.apartment.findMany({
    where: { ownerId: userId },
    orderBy: [{ building: 'asc' }, { number: 'asc' }],
  });

  const balances = await getBalanceMap(apartments.map((a) => a.id));

  return apartments.map((apt) => ({
    id: apt.id,
    building: apt.building,
    number: apt.number,
    label: apartmentLabel(apt),
    area: Number(apt.area),
    balance: round2(balances.get(apt.id) ?? 0),
  }));
};

export const listAllApartments = async () => {
  const apartments = await prisma.apartment.findMany({
    include: { owner: { select: { name: true } } },
    orderBy: [{ building: 'asc' }, { number: 'asc' }],
  });

  const balances = await getBalanceMap();

  return apartments.map((apt) => ({
    id: apt.id,
    building: apt.building,
    number: apt.number,
    area: Number(apt.area),
    label: apartmentLabel(apt),
    owner: apt.owner ? apt.owner.name : '—',
    balance: round2(balances.get(apt.id) ?? 0),
  }));
};

export const createApartment = async (
  actor: PublicUser,
  body: { building?: unknown; number?: unknown; area?: unknown },
) => {
  const building = typeof body.building === 'string' ? body.building.trim() : '';
  const number = typeof body.number === 'string' ? body.number.trim() : '';
  const area = Number(body.area);

  if (!building || !number) {
    throw createHttpError('Заповніть будинок і номер квартири', 400);
  }
  if (!Number.isFinite(area) || area <= 0) {
    throw createHttpError('Площа має бути більшою за 0', 400);
  }

  const existing = await prisma.apartment.findUnique({
    where: { building_number: { building, number } },
  });
  if (existing) {
    throw createHttpError('Така квартира вже існує', 409);
  }

  const created = await prisma.apartment.create({
    data: { building, number, area: round2(area), ownerId: null },
  });

  await writeAuditLog(actor, 'Додано квартиру', apartmentLabel(created));

  return {
    id: created.id,
    building: created.building,
    number: created.number,
    area: Number(created.area),
    label: apartmentLabel(created),
    owner: '—',
    balance: 0,
  };
};

export const listDebtors = async () => {
  const apartments = await listAllApartments();
  return apartments.filter((a) => a.balance < 0).sort((a, b) => a.balance - b.balance);
};

export const listMyCharges = async (userId: number) => {
  const charges = await prisma.charge.findMany({
    where: { apartment: { ownerId: userId } },
    include: {
      apartment: { select: { building: true, number: true } },
      chargeType: { select: { name: true } },
    },
    orderBy: [{ month: 'desc' }, { id: 'desc' }],
  });

  return charges.map((c) => ({
    id: c.id,
    month: formatDateOnly(c.month),
    apartment: apartmentLabel(c.apartment),
    type: c.chargeType.name,
    amount: Number(c.amount),
  }));
};

export const generateMonthlyCharges = async (
  actor: PublicUser,
  body: { typeId?: unknown; month?: unknown },
) => {
  const typeId = parsePositiveInt(body.typeId, 'вид внеску');
  const monthStr = typeof body.month === 'string' ? body.month.trim() : '';

  if (!/^\d{4}-\d{2}$/.test(monthStr)) {
    throw createHttpError('Оберіть місяць', 400);
  }

  const chargeType = await prisma.chargeType.findUnique({ where: { id: typeId } });
  if (!chargeType) {
    throw createHttpError('Вид внеску не знайдено', 404);
  }

  const monthDate = new Date(`${monthStr}-01T00:00:00.000Z`);
  const apartments = await prisma.apartment.findMany();
  const existing = await prisma.charge.findMany({
    where: { chargeTypeId: typeId, month: monthDate },
    select: { apartmentId: true },
  });
  const existingSet = new Set(existing.map((e) => e.apartmentId));

  const rate = Number(chargeType.rate);
  const toCreate = apartments
    .filter((apt) => !existingSet.has(apt.id))
    .map((apt) => ({
      apartmentId: apt.id,
      chargeTypeId: typeId,
      month: monthDate,
      amount:
        chargeType.method === ChargeMethod.per_m2
          ? round2(Number(apt.area) * rate)
          : round2(rate),
    }));

  if (toCreate.length > 0) {
    await prisma.charge.createMany({ data: toCreate, skipDuplicates: true });
  }

  await writeAuditLog(actor, 'Сформовано нарахування', `${monthStr}: ${toCreate.length}`);

  return { created: toCreate.length };
};

export const listMyPayments = async (userId: number) => {
  const payments = await prisma.payment.findMany({
    where: { apartment: { ownerId: userId } },
    include: { apartment: { select: { building: true, number: true } } },
    orderBy: [{ date: 'desc' }, { id: 'desc' }],
  });

  return payments.map((p) => ({
    id: p.id,
    date: formatDateOnly(p.date),
    apartment: apartmentLabel(p.apartment),
    note: p.note,
    amount: Number(p.amount),
  }));
};

export const listRecentPayments = async () => {
  const payments = await prisma.payment.findMany({
    include: { apartment: { select: { building: true, number: true } } },
    orderBy: [{ date: 'desc' }, { id: 'desc' }],
    take: 20,
  });

  return payments.map((p) => ({
    id: p.id,
    date: formatDateOnly(p.date),
    apartment: apartmentLabel(p.apartment),
    note: p.note,
    amount: Number(p.amount),
  }));
};

export const createPayment = async (
  actor: PublicUser,
  body: { apartmentId?: unknown; date?: unknown; amount?: unknown; note?: unknown },
) => {
  const apartmentId = parsePositiveInt(body.apartmentId, 'квартира');
  const dateStr = typeof body.date === 'string' ? body.date.trim() : '';
  const amount = Number(body.amount);
  const note = typeof body.note === 'string' ? body.note.trim() : '';

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw createHttpError('Вкажіть дату оплати', 400);
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    throw createHttpError('Сума оплати має бути більшою за 0', 400);
  }

  const apartment = await prisma.apartment.findUnique({ where: { id: apartmentId } });
  if (!apartment) {
    throw createHttpError('Оберіть квартиру', 404);
  }

  const roundedAmount = round2(amount);
  const payment = await prisma.payment.create({
    data: {
      apartmentId,
      date: new Date(`${dateStr}T00:00:00.000Z`),
      amount: roundedAmount,
      note,
    },
  });

  await writeAuditLog(
    actor,
    'Зареєстровано оплату',
    `${apartmentLabel(apartment)}: ${roundedAmount.toFixed(2)}`,
  );

  return {
    id: payment.id,
    date: formatDateOnly(payment.date),
    apartment: apartmentLabel(apartment),
    note: payment.note,
    amount: Number(payment.amount),
  };
};
