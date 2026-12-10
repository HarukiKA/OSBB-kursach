import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/prisma';
import { ChargeMethod, RequestStatus, Role } from '../src/generated/prisma/enums';

const DEMO_USERS: Array<{ email: string; password: string; name: string; role: Role }> = [
  { email: 'owner@osbb.ua', password: 'owner123', name: 'Олена Коваль', role: Role.owner },
  { email: 'staff@osbb.ua', password: 'staff123', name: 'Іван Мельник', role: Role.staff },
  { email: 'admin@osbb.ua', password: 'admin123', name: 'Адміністратор', role: Role.admin },
  { email: 'petrenko@osbb.ua', password: 'owner123', name: 'Петро Петренко', role: Role.owner },
];

const round2 = (value: number): number => Math.round(value * 100) / 100;

async function main() {
  // 1. Users
  const usersByEmail = new Map<string, { id: number; name: string }>();
  for (const u of DEMO_USERS) {
    const passwordHash = await bcrypt.hash(u.password, 10);
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role, passwordHash, active: true },
      create: { email: u.email, name: u.name, role: u.role, passwordHash, active: true },
    });
    usersByEmail.set(u.email, { id: user.id, name: user.name });
  }
  console.log(`Seeded ${usersByEmail.size} users.`);

  const owner = usersByEmail.get('owner@osbb.ua')!;
  const staff = usersByEmail.get('staff@osbb.ua')!;
  const petrenko = usersByEmail.get('petrenko@osbb.ua')!;

  // 2. Apartments
  const demoApartments = [
    { building: 'Будинок 1', number: '12', area: 50, ownerId: owner.id },
    { building: 'Будинок 1', number: '13', area: 62.5, ownerId: petrenko.id },
    { building: 'Будинок 1', number: '14', area: 48.2, ownerId: null },
  ];

  const apartmentsByNumber = new Map<string, { id: number; area: number }>();
  for (const apt of demoApartments) {
    const record = await prisma.apartment.upsert({
      where: {
        building_number: { building: apt.building, number: apt.number },
      },
      update: { area: apt.area, ownerId: apt.ownerId },
      create: {
        building: apt.building,
        number: apt.number,
        area: apt.area,
        ownerId: apt.ownerId,
      },
    });
    apartmentsByNumber.set(apt.number, { id: record.id, area: Number(record.area) });
  }
  console.log(`Seeded ${apartmentsByNumber.size} apartments.`);

  // 3. Charge types
  const demoChargeTypes: Array<{ name: string; method: ChargeMethod; rate: number }> = [
    { name: 'Утримання будинку', method: ChargeMethod.per_m2, rate: 12.5 },
    { name: 'Внесок на ремонт даху', method: ChargeMethod.fixed, rate: 150 },
  ];

  const chargeTypes = [];
  for (const ct of demoChargeTypes) {
    const record = await prisma.chargeType.upsert({
      where: { name: ct.name },
      update: { method: ct.method, rate: ct.rate },
      create: { name: ct.name, method: ct.method, rate: ct.rate },
    });
    chargeTypes.push(record);
  }
  console.log(`Seeded ${chargeTypes.length} charge types.`);

  // 4. Charges (2026-10-01)
  const chargeMonth = new Date('2026-10-01T00:00:00.000Z');
  let chargeCount = 0;
  for (const apt of apartmentsByNumber.values()) {
    for (const ct of chargeTypes) {
      const rate = Number(ct.rate);
      const amount = ct.method === ChargeMethod.per_m2 ? round2(apt.area * rate) : round2(rate);
      await prisma.charge.upsert({
        where: {
          apartmentId_chargeTypeId_month: {
            apartmentId: apt.id,
            chargeTypeId: ct.id,
            month: chargeMonth,
          },
        },
        update: { amount },
        create: {
          apartmentId: apt.id,
          chargeTypeId: ct.id,
          month: chargeMonth,
          amount,
        },
      });
      chargeCount++;
    }
  }
  console.log(`Seeded ${chargeCount} charges.`);

  // 5. Payments
  const apt12 = apartmentsByNumber.get('12')!;
  const apt13 = apartmentsByNumber.get('13')!;
  const demoPayments = [
    { apartmentId: apt12.id, date: new Date('2026-10-15T00:00:00.000Z'), amount: 775, note: 'Жовтень' },
    { apartmentId: apt13.id, date: new Date('2026-10-20T00:00:00.000Z'), amount: 500, note: '' },
  ];

  let paymentCount = 0;
  for (const p of demoPayments) {
    const existing = await prisma.payment.findFirst({
      where: {
        apartmentId: p.apartmentId,
        date: p.date,
        amount: p.amount,
        note: p.note,
      },
    });
    if (!existing) {
      await prisma.payment.create({ data: p });
    }
    paymentCount++;
  }
  console.log(`Seeded ${paymentCount} payments.`);

  // 6. Requests & comments
  const demoRequestTitle = 'Не світить лампа в під’їзді';
  let request = await prisma.request.findFirst({
    where: {
      userId: owner.id,
      apartmentId: apt12.id,
      title: demoRequestTitle,
    },
  });
  if (!request) {
    request = await prisma.request.create({
      data: {
        userId: owner.id,
        apartmentId: apt12.id,
        title: demoRequestTitle,
        description: '3 поверх, друга секція.',
        status: RequestStatus.in_progress,
        createdAt: new Date('2026-11-18T10:00:00.000Z'),
      },
    });
  }

  const demoCommentText = 'Передано електрику.';
  const existingComment = await prisma.requestComment.findFirst({
    where: {
      requestId: request.id,
      authorId: staff.id,
      text: demoCommentText,
    },
  });
  if (!existingComment) {
    await prisma.requestComment.create({
      data: {
        requestId: request.id,
        authorId: staff.id,
        text: demoCommentText,
        createdAt: new Date('2026-11-19T09:00:00.000Z'),
      },
    });
  }
  console.log('Seeded demo request and comment.');

  // 7. Announcements
  const demoAnnouncements = [
    {
      title: 'Відключення води 27 листопада',
      text: 'З 10:00 до 14:00 через планові роботи на мережі.',
      publishedAt: new Date('2026-11-22T08:00:00.000Z'),
      authorId: staff.id,
    },
    {
      title: 'Загальні збори співвласників',
      text: 'Збори відбудуться 5 грудня о 18:00 у дворі будинку.',
      publishedAt: new Date('2026-11-15T08:00:00.000Z'),
      authorId: staff.id,
    },
  ];

  for (const a of demoAnnouncements) {
    const existing = await prisma.announcement.findFirst({
      where: { title: a.title },
    });
    if (!existing) {
      await prisma.announcement.create({ data: a });
    }
  }
  console.log(`Seeded ${demoAnnouncements.length} announcements.`);

  // 8. Polls, options & votes
  const pollQuestion = 'Чи погоджуєте встановлення відеонагляду в під’їздах?';
  const closesAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  closesAt.setUTCHours(0, 0, 0, 0);

  let poll = await prisma.poll.findFirst({
    where: { question: pollQuestion },
    include: { options: true },
  });

  if (!poll) {
    poll = await prisma.poll.create({
      data: {
        question: pollQuestion,
        closesAt,
        authorId: staff.id,
        options: {
          create: [{ text: 'Так' }, { text: 'Ні' }, { text: 'Утримуюсь' }],
        },
      },
      include: { options: true },
    });
  }

  const yesOption = poll.options.find((opt) => opt.text === 'Так');
  if (yesOption) {
    await prisma.pollVote.upsert({
      where: {
        pollId_userId: { pollId: poll.id, userId: petrenko.id },
      },
      update: { optionId: yesOption.id },
      create: {
        pollId: poll.id,
        optionId: yesOption.id,
        userId: petrenko.id,
      },
    });
  }
  console.log('Seeded demo poll, options, and vote.');

  // 9. Audit logs
  const demoLogs = [
    {
      userId: staff.id,
      userName: staff.name,
      action: 'Сформовано нарахування',
      details: '2026-10',
      createdAt: new Date('2026-10-01T09:12:00.000Z'),
    },
    {
      userId: staff.id,
      userName: staff.name,
      action: 'Зареєстровано оплату',
      details: 'кв. 12: 775.00',
      createdAt: new Date('2026-10-15T14:03:00.000Z'),
    },
  ];

  for (const entry of demoLogs) {
    const existing = await prisma.auditLog.findFirst({
      where: {
        action: entry.action,
        details: entry.details,
      },
    });
    if (!existing) {
      await prisma.auditLog.create({ data: entry });
    }
  }
  console.log(`Seeded ${demoLogs.length} audit log entries.`);
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
