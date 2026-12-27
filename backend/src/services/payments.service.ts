import { prisma } from '../config/prisma';
import { Prisma } from '../generated/prisma/client';
import { PaymentStatus, Role } from '../generated/prisma/enums';
import {
  createHttpError,
  parseOptionalDate,
  parsePeriod,
  parsePositiveDecimalString,
  parsePositiveInt,
} from '../utils/http';
import { PublicUser } from './auth.service';

export interface TariffDto {
  id: number;
  name: string;
  description: string | null;
  unit: string;
  rate: string;
  active: boolean;
  effectiveFrom: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaymentDto {
  id: number;
  apartmentId: number;
  userId: number | null;
  tariffId: number | null;
  amount: string;
  period: string;
  status: PaymentStatus;
  description: string | null;
  dueDate: Date | null;
  paidAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  apartment: {
    id: number;
    number: string;
    entrance: number;
    floor: number;
    area: string;
  };
  user: {
    id: number;
    name: string;
    email: string;
  } | null;
  tariff: {
    id: number;
    name: string;
    unit: string;
    rate: string;
  } | null;
}

export interface PaymentsSummaryDto {
  count: number;
  totalAmount: string;
  paidAmount: string;
  pendingAmount: string;
  overdueAmount: string;
}

export interface PaymentListFilters {
  apartmentId?: unknown;
  userId?: unknown;
  tariffId?: unknown;
  status?: unknown;
  period?: unknown;
  fromPeriod?: unknown;
  toPeriod?: unknown;
}

export interface CreatePaymentInput {
  apartmentId?: unknown;
  userId?: unknown;
  tariffId?: unknown;
  amount?: unknown;
  period?: unknown;
  status?: unknown;
  description?: unknown;
  dueDate?: unknown;
  paidAt?: unknown;
}

export interface UpdatePaymentInput {
  apartmentId?: unknown;
  userId?: unknown;
  tariffId?: unknown;
  amount?: unknown;
  period?: unknown;
  status?: unknown;
  description?: unknown;
  dueDate?: unknown;
  paidAt?: unknown;
}

export interface UpsertTariffInput {
  name?: unknown;
  description?: unknown;
  unit?: unknown;
  rate?: unknown;
  active?: unknown;
  effectiveFrom?: unknown;
}

const PAYMENT_DETAIL_SELECT = {
  id: true,
  apartmentId: true,
  userId: true,
  tariffId: true,
  amount: true,
  period: true,
  status: true,
  description: true,
  dueDate: true,
  paidAt: true,
  createdAt: true,
  updatedAt: true,
  apartment: {
    select: {
      id: true,
      number: true,
      entrance: true,
      floor: true,
      area: true,
    },
  },
  user: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
  tariff: {
    select: {
      id: true,
      name: true,
      unit: true,
      rate: true,
    },
  },
} as const;

type SelectedPaymentRow = Prisma.PaymentGetPayload<{
  select: typeof PAYMENT_DETAIL_SELECT;
}>;

const mapToPaymentDto = (row: SelectedPaymentRow): PaymentDto => ({
  id: row.id,
  apartmentId: row.apartmentId,
  userId: row.userId,
  tariffId: row.tariffId,
  amount: row.amount.toFixed(2),
  period: row.period,
  status: row.status,
  description: row.description,
  dueDate: row.dueDate,
  paidAt: row.paidAt,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
  apartment: {
    id: row.apartment.id,
    number: row.apartment.number,
    entrance: row.apartment.entrance,
    floor: row.apartment.floor,
    area: row.apartment.area.toFixed(2),
  },
  user: row.user,
  tariff: row.tariff
    ? {
        id: row.tariff.id,
        name: row.tariff.name,
        unit: row.tariff.unit,
        rate: row.tariff.rate.toFixed(2),
      }
    : null,
});

const parsePaymentStatus = (value: unknown): PaymentStatus => {
  if (
    value === PaymentStatus.PENDING ||
    value === PaymentStatus.PAID ||
    value === PaymentStatus.OVERDUE ||
    value === PaymentStatus.CANCELLED
  ) {
    return value;
  }
  throw createHttpError(
    'Некоректний статус платежу (допустимі: PENDING, PAID, OVERDUE, CANCELLED)',
    400,
  );
};

const buildSummary = (rows: SelectedPaymentRow[]): PaymentsSummaryDto => {
  let total = new Prisma.Decimal(0);
  let paid = new Prisma.Decimal(0);
  let pending = new Prisma.Decimal(0);
  let overdue = new Prisma.Decimal(0);

  for (const row of rows) {
    if (row.status === PaymentStatus.CANCELLED) {
      continue;
    }
    total = total.add(row.amount);
    if (row.status === PaymentStatus.PAID) {
      paid = paid.add(row.amount);
    } else if (row.status === PaymentStatus.PENDING) {
      pending = pending.add(row.amount);
    } else if (row.status === PaymentStatus.OVERDUE) {
      overdue = overdue.add(row.amount);
    }
  }

  return {
    count: rows.length,
    totalAmount: total.toFixed(2),
    paidAmount: paid.toFixed(2),
    pendingAmount: pending.toFixed(2),
    overdueAmount: overdue.toFixed(2),
  };
};

export const listPayments = async (
  actor: PublicUser,
  filters: PaymentListFilters,
): Promise<{ payments: PaymentDto[]; summary: PaymentsSummaryDto }> => {
  const where: Prisma.PaymentWhereInput = {};

  if (actor.role === Role.RESIDENT) {
    if (filters.apartmentId !== undefined && filters.apartmentId !== '') {
      const requestedAptId = parsePositiveInt(filters.apartmentId, 'apartmentId');
      if (actor.apartmentId !== requestedAptId) {
        throw createHttpError('Доступ до платежів чужої квартири заборонено', 403);
      }
    }
    if (filters.userId !== undefined && filters.userId !== '') {
      const requestedUserId = parsePositiveInt(filters.userId, 'userId');
      if (actor.id !== requestedUserId) {
        throw createHttpError('Доступ до платежів іншого користувача заборонено', 403);
      }
    }

    if (actor.apartmentId) {
      where.apartmentId = actor.apartmentId;
    } else {
      where.userId = actor.id;
    }
  } else {
    if (filters.apartmentId !== undefined && filters.apartmentId !== '') {
      where.apartmentId = parsePositiveInt(filters.apartmentId, 'apartmentId');
    }
    if (filters.userId !== undefined && filters.userId !== '') {
      where.userId = parsePositiveInt(filters.userId, 'userId');
    }
  }

  if (filters.tariffId !== undefined && filters.tariffId !== '') {
    where.tariffId = parsePositiveInt(filters.tariffId, 'tariffId');
  }

  if (filters.status !== undefined && filters.status !== '') {
    where.status = parsePaymentStatus(filters.status);
  }

  if (filters.period !== undefined && filters.period !== '') {
    where.period = parsePeriod(filters.period, 'period');
  } else if (
    (filters.fromPeriod !== undefined && filters.fromPeriod !== '') ||
    (filters.toPeriod !== undefined && filters.toPeriod !== '')
  ) {
    const periodFilter: Prisma.StringFilter = {};
    if (filters.fromPeriod !== undefined && filters.fromPeriod !== '') {
      periodFilter.gte = parsePeriod(filters.fromPeriod, 'fromPeriod');
    }
    if (filters.toPeriod !== undefined && filters.toPeriod !== '') {
      periodFilter.lte = parsePeriod(filters.toPeriod, 'toPeriod');
    }
    where.period = periodFilter;
  }

  const rows = await prisma.payment.findMany({
    where,
    select: PAYMENT_DETAIL_SELECT,
    orderBy: [{ period: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
  });

  return {
    payments: rows.map(mapToPaymentDto),
    summary: buildSummary(rows),
  };
};

export const getPaymentById = async (
  actor: PublicUser,
  paymentId: number,
): Promise<PaymentDto> => {
  const row = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: PAYMENT_DETAIL_SELECT,
  });

  if (!row) {
    throw createHttpError(`Платіж з ID ${paymentId} не знайдено`, 404);
  }

  if (actor.role === Role.RESIDENT) {
    const ownsByApartment = actor.apartmentId !== null && row.apartmentId === actor.apartmentId;
    const ownsByUser = row.userId === actor.id;
    if (!ownsByApartment && !ownsByUser) {
      throw createHttpError('Доступ до чужого платежу заборонено', 403);
    }
  }

  return mapToPaymentDto(row);
};

export const createPayment = async (
  actor: PublicUser,
  input: CreatePaymentInput,
): Promise<PaymentDto> => {
  let apartmentId: number;
  let userId: number | null = null;
  let status: PaymentStatus = PaymentStatus.PENDING;

  if (actor.role === Role.RESIDENT) {
    if (!actor.apartmentId) {
      throw createHttpError('Ваш обліковий запис ще не прив’язаний до жодної квартири', 400);
    }
    if (input.apartmentId !== undefined && input.apartmentId !== null && input.apartmentId !== '') {
      const requestedAptId = parsePositiveInt(input.apartmentId, 'apartmentId');
      if (requestedAptId !== actor.apartmentId) {
        throw createHttpError('Створення платежу для чужої квартири заборонено', 403);
      }
    }
    apartmentId = actor.apartmentId;
    userId = actor.id;
    status = PaymentStatus.PAID;
  } else {
    apartmentId = parsePositiveInt(input.apartmentId, 'apartmentId');
    if (input.userId !== undefined && input.userId !== null && input.userId !== '') {
      userId = parsePositiveInt(input.userId, 'userId');
      const targetUser = await prisma.user.findUnique({ where: { id: userId } });
      if (!targetUser) {
        throw createHttpError(`Користувача з ID ${userId} не знайдено`, 404);
      }
    }
    if (input.status !== undefined) {
      status = parsePaymentStatus(input.status);
    }
  }

  const apartment = await prisma.apartment.findUnique({ where: { id: apartmentId } });
  if (!apartment) {
    throw createHttpError(`Квартиру з ID ${apartmentId} не знайдено`, 404);
  }

  const period = parsePeriod(input.period, 'period');

  let tariffId: number | null = null;
  let resolvedTariff: { id: number; name: string; unit: string; rate: Prisma.Decimal } | null =
    null;

  if (input.tariffId !== undefined && input.tariffId !== null && input.tariffId !== '') {
    tariffId = parsePositiveInt(input.tariffId, 'tariffId');
    resolvedTariff = await prisma.tariff.findUnique({
      where: { id: tariffId },
      select: { id: true, name: true, unit: true, rate: true },
    });
    if (!resolvedTariff) {
      throw createHttpError(`Тариф з ID ${tariffId} не знайдено`, 404);
    }
  }

  let amountDecimalString: string;
  if (input.amount !== undefined && input.amount !== null && input.amount !== '') {
    amountDecimalString = parsePositiveDecimalString(input.amount, 'amount');
  } else if (resolvedTariff) {
    const calculated =
      resolvedTariff.unit === 'м²'
        ? apartment.area.mul(resolvedTariff.rate)
        : resolvedTariff.rate;
    amountDecimalString = calculated.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP).toFixed(2);
  } else {
    throw createHttpError(
      'Вкажіть суму платежу (amount) або оберіть тариф (tariffId) для автоматичного розрахунку',
      400,
    );
  }

  let description: string | null = null;
  if (input.description !== undefined && input.description !== null && input.description !== '') {
    if (typeof input.description !== 'string') {
      throw createHttpError('Некоректний формат опису платежу', 400);
    }
    description = input.description.trim();
  } else if (resolvedTariff) {
    description = `${resolvedTariff.name} за період ${period}`;
  }

  const dueDate =
    input.dueDate !== undefined ? parseOptionalDate(input.dueDate, 'dueDate') : null;

  let paidAt: Date | null = null;
  if (status === PaymentStatus.PAID) {
    paidAt =
      input.paidAt !== undefined ? parseOptionalDate(input.paidAt, 'paidAt') ?? new Date() : new Date();
  } else if (input.paidAt !== undefined) {
    paidAt = parseOptionalDate(input.paidAt, 'paidAt');
  }

  const created = await prisma.payment.create({
    data: {
      apartmentId,
      userId,
      tariffId,
      amount: new Prisma.Decimal(amountDecimalString),
      period,
      status,
      description,
      dueDate,
      paidAt,
    },
    select: PAYMENT_DETAIL_SELECT,
  });

  return mapToPaymentDto(created);
};

export const updatePayment = async (
  actor: PublicUser,
  paymentId: number,
  input: UpdatePaymentInput,
): Promise<PaymentDto> => {
  const existing = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!existing) {
    throw createHttpError(`Платіж з ID ${paymentId} не знайдено`, 404);
  }

  if (actor.role === Role.RESIDENT) {
    if (!actor.apartmentId || existing.apartmentId !== actor.apartmentId) {
      throw createHttpError('Доступ до чужого платежу заборонено', 403);
    }
    const allowedOnlyPay =
      input.status === PaymentStatus.PAID &&
      input.amount === undefined &&
      input.period === undefined &&
      input.apartmentId === undefined &&
      input.tariffId === undefined &&
      input.dueDate === undefined;

    if (!allowedOnlyPay) {
      throw createHttpError(
        'Мешканець може лише підтвердити оплату власного рахунку (status: "PAID")',
        403,
      );
    }
    if (existing.status === PaymentStatus.PAID || existing.status === PaymentStatus.CANCELLED) {
      throw createHttpError(`Рахунок вже має статус ${existing.status}`, 400);
    }

    const paid = await prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: PaymentStatus.PAID,
        paidAt: new Date(),
        userId: actor.id,
      },
      select: PAYMENT_DETAIL_SELECT,
    });
    return mapToPaymentDto(paid);
  }

  const data: Prisma.PaymentUncheckedUpdateInput = {};

  if (input.apartmentId !== undefined) {
    const apartmentId = parsePositiveInt(input.apartmentId, 'apartmentId');
    const apartment = await prisma.apartment.findUnique({ where: { id: apartmentId } });
    if (!apartment) {
      throw createHttpError(`Квартиру з ID ${apartmentId} не знайдено`, 404);
    }
    data.apartmentId = apartmentId;
  }

  if (input.userId !== undefined) {
    if (input.userId === null || input.userId === '') {
      data.userId = null;
    } else {
      const userId = parsePositiveInt(input.userId, 'userId');
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) {
        throw createHttpError(`Користувача з ID ${userId} не знайдено`, 404);
      }
      data.userId = userId;
    }
  }

  if (input.tariffId !== undefined) {
    if (input.tariffId === null || input.tariffId === '') {
      data.tariffId = null;
    } else {
      const tariffId = parsePositiveInt(input.tariffId, 'tariffId');
      const tariff = await prisma.tariff.findUnique({ where: { id: tariffId } });
      if (!tariff) {
        throw createHttpError(`Тариф з ID ${tariffId} не знайдено`, 404);
      }
      data.tariffId = tariffId;
    }
  }

  if (input.amount !== undefined) {
    data.amount = new Prisma.Decimal(parsePositiveDecimalString(input.amount, 'amount'));
  }

  if (input.period !== undefined) {
    data.period = parsePeriod(input.period, 'period');
  }

  if (input.description !== undefined) {
    if (input.description === null || input.description === '') {
      data.description = null;
    } else if (typeof input.description === 'string') {
      data.description = input.description.trim();
    } else {
      throw createHttpError('Некоректний формат опису платежу', 400);
    }
  }

  if (input.dueDate !== undefined) {
    data.dueDate = parseOptionalDate(input.dueDate, 'dueDate');
  }

  if (input.status !== undefined) {
    const nextStatus = parsePaymentStatus(input.status);
    data.status = nextStatus;
    if (nextStatus === PaymentStatus.PAID && existing.status !== PaymentStatus.PAID) {
      data.paidAt =
        input.paidAt !== undefined
          ? parseOptionalDate(input.paidAt, 'paidAt') ?? new Date()
          : new Date();
    } else if (
      nextStatus !== PaymentStatus.PAID &&
      input.paidAt === undefined
    ) {
      data.paidAt = null;
    }
  }

  if (input.paidAt !== undefined && data.paidAt === undefined) {
    data.paidAt = parseOptionalDate(input.paidAt, 'paidAt');
  }

  const updated = await prisma.payment.update({
    where: { id: paymentId },
    data,
    select: PAYMENT_DETAIL_SELECT,
  });

  return mapToPaymentDto(updated);
};

// --- Tariffs reference endpoints (/api/tariffs) ---

const mapToTariffDto = (t: {
  id: number;
  name: string;
  description: string | null;
  unit: string;
  rate: Prisma.Decimal;
  active: boolean;
  effectiveFrom: Date;
  createdAt: Date;
  updatedAt: Date;
}): TariffDto => ({
  id: t.id,
  name: t.name,
  description: t.description,
  unit: t.unit,
  rate: t.rate.toFixed(2),
  active: t.active,
  effectiveFrom: t.effectiveFrom,
  createdAt: t.createdAt,
  updatedAt: t.updatedAt,
});

export const listTariffs = async (onlyActive?: boolean): Promise<TariffDto[]> => {
  const rows = await prisma.tariff.findMany({
    where: onlyActive ? { active: true } : undefined,
    orderBy: { id: 'asc' },
  });
  return rows.map(mapToTariffDto);
};

export const createTariff = async (input: UpsertTariffInput): Promise<TariffDto> => {
  if (typeof input.name !== 'string' || input.name.trim().length < 2) {
    throw createHttpError('Вкажіть назву тарифу (мінімум 2 символи)', 400);
  }
  const name = input.name.trim();
  const duplicate = await prisma.tariff.findUnique({ where: { name } });
  if (duplicate) {
    throw createHttpError('Тариф з такою назвою вже існує', 409);
  }

  const rate = new Prisma.Decimal(parsePositiveDecimalString(input.rate, 'rate'));
  const unit =
    typeof input.unit === 'string' && input.unit.trim() ? input.unit.trim() : 'м²';
  const description =
    typeof input.description === 'string' && input.description.trim()
      ? input.description.trim()
      : null;
  const active = typeof input.active === 'boolean' ? input.active : true;
  const effectiveFrom =
    input.effectiveFrom !== undefined
      ? parseOptionalDate(input.effectiveFrom, 'effectiveFrom') ?? new Date()
      : new Date();

  const created = await prisma.tariff.create({
    data: { name, description, unit, rate, active, effectiveFrom },
  });
  return mapToTariffDto(created);
};

export const updateTariff = async (
  tariffId: number,
  input: UpsertTariffInput,
): Promise<TariffDto> => {
  const existing = await prisma.tariff.findUnique({ where: { id: tariffId } });
  if (!existing) {
    throw createHttpError(`Тариф з ID ${tariffId} не знайдено`, 404);
  }

  const data: Prisma.TariffUpdateInput = {};

  if (input.name !== undefined) {
    if (typeof input.name !== 'string' || input.name.trim().length < 2) {
      throw createHttpError('Назва тарифу має містити щонайменше 2 символи', 400);
    }
    const name = input.name.trim();
    if (name !== existing.name) {
      const duplicate = await prisma.tariff.findUnique({ where: { name } });
      if (duplicate) {
        throw createHttpError('Тариф з такою назвою вже існує', 409);
      }
      data.name = name;
    }
  }

  if (input.description !== undefined) {
    data.description =
      input.description === null || input.description === ''
        ? null
        : String(input.description).trim();
  }

  if (input.unit !== undefined) {
    if (typeof input.unit !== 'string' || !input.unit.trim()) {
      throw createHttpError('Одиниця виміру не може бути порожньою', 400);
    }
    data.unit = input.unit.trim();
  }

  if (input.rate !== undefined) {
    data.rate = new Prisma.Decimal(parsePositiveDecimalString(input.rate, 'rate'));
  }

  if (input.active !== undefined) {
    if (typeof input.active !== 'boolean') {
      throw createHttpError('Поле active має бути boolean', 400);
    }
    data.active = input.active;
  }

  if (input.effectiveFrom !== undefined) {
    const dt = parseOptionalDate(input.effectiveFrom, 'effectiveFrom');
    if (!dt) {
      throw createHttpError('Поле effectiveFrom не може бути порожнім', 400);
    }
    data.effectiveFrom = dt;
  }

  const updated = await prisma.tariff.update({
    where: { id: tariffId },
    data,
  });

  return mapToTariffDto(updated);
};
