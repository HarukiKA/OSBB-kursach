import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/prisma';
import {
  PaymentStatus,
  RequestPriority,
  RequestStatus,
  Role,
} from '../src/generated/prisma/enums';

async function main() {
  console.log('Очищення попередніх даних у базі osbb_db_kurs...');
  await prisma.$transaction([
    prisma.payment.deleteMany(),
    prisma.request.deleteMany(),
    prisma.user.deleteMany(),
    prisma.tariff.deleteMany(),
    prisma.apartment.deleteMany(),
  ]);

  console.log('Створення квартир...');
  const apt12 = await prisma.apartment.create({
    data: { number: '12', entrance: 1, floor: 3, area: '54.80', roomsCount: 2 },
  });
  const apt18 = await prisma.apartment.create({
    data: { number: '18', entrance: 1, floor: 5, area: '72.40', roomsCount: 3 },
  });
  const apt24 = await prisma.apartment.create({
    data: { number: '24', entrance: 1, floor: 7, area: '38.60', roomsCount: 1 },
  });
  const apt35 = await prisma.apartment.create({
    data: { number: '35', entrance: 2, floor: 2, area: '56.20', roomsCount: 2 },
  });
  const apt47 = await prisma.apartment.create({
    data: { number: '47', entrance: 2, floor: 6, area: '76.90', roomsCount: 3 },
  });
  const apt52 = await prisma.apartment.create({
    data: { number: '52', entrance: 2, floor: 8, area: '41.10', roomsCount: 1 },
  });

  console.log('Створення тарифів ОСББ...');
  const tariffMaintenance = await prisma.tariff.create({
    data: {
      name: 'Утримання будинку та прибудинкової території',
      description: 'Прибирання під’їздів і двору, освітлення місць загального користування, обслуговування ліфтів та мереж',
      unit: 'м²',
      rate: '9.50',
      active: true,
      effectiveFrom: new Date('2026-01-01T00:00:00Z'),
    },
  });

  const tariffWaste = await prisma.tariff.create({
    data: {
      name: 'Вивіз побутових відходів',
      description: 'Регулярний вивіз твердих та великогабаритних побутових відходів',
      unit: 'квартира',
      rate: '65.00',
      active: true,
      effectiveFrom: new Date('2026-01-01T00:00:00Z'),
    },
  });

  const tariffRepairFund = await prisma.tariff.create({
    data: {
      name: 'Внесок до резервного ремонтного фонду',
      description: 'Накопичення коштів на поточний і капітальний ремонт даху, фасаду та інженерних комунікацій',
      unit: 'м²',
      rate: '3.20',
      active: true,
      effectiveFrom: new Date('2026-01-01T00:00:00Z'),
    },
  });

  console.log('Створення адміністратора та мешканців...');
  const admin = await prisma.user.create({
    data: {
      email: 'b.savchuk@osbb-zatyshok.ua',
      passwordHash: await bcrypt.hash('Savchuk#Admin2026', 10),
      name: 'Савчук Богдан Ігорович',
      phone: '+380673451289',
      role: Role.ADMIN,
      active: true,
    },
  });

  const kovalchuk = await prisma.user.create({
    data: {
      email: 'o.kovalchuk@ukr.net',
      passwordHash: await bcrypt.hash('Kovalchuk!12osbb', 10),
      name: 'Ковальчук Оксана Петрівна',
      phone: '+380504128834',
      role: Role.RESIDENT,
      active: true,
      apartmentId: apt12.id,
    },
  });

  const melnyk = await prisma.user.create({
    data: {
      email: 't.melnyk@gmail.com',
      passwordHash: await bcrypt.hash('Melnyk!18osbb', 10),
      name: 'Мельник Тарас Васильович',
      phone: '+380637894512',
      role: Role.RESIDENT,
      active: true,
      apartmentId: apt18.id,
    },
  });

  const lysenko = await prisma.user.create({
    data: {
      email: 'i.lysenko@ukr.net',
      passwordHash: await bcrypt.hash('Lysenko!24osbb', 10),
      name: 'Лисенко Ірина Миколаївна',
      phone: '+380972349076',
      role: Role.RESIDENT,
      active: true,
      apartmentId: apt24.id,
    },
  });

  const bondarenko = await prisma.user.create({
    data: {
      email: 'd.bondarenko@gmail.com',
      passwordHash: await bcrypt.hash('Bondarenko!35osbb', 10),
      name: 'Бондаренко Дмитро Олександрович',
      phone: '+380668913405',
      role: Role.RESIDENT,
      active: true,
      apartmentId: apt35.id,
    },
  });

  const shevchenko = await prisma.user.create({
    data: {
      email: 'n.shevchenko@ukr.net',
      passwordHash: await bcrypt.hash('Shevchenko!47osbb', 10),
      name: 'Шевченко Наталія Сергіївна',
      phone: '+380935671198',
      role: Role.RESIDENT,
      active: true,
      apartmentId: apt47.id,
    },
  });

  console.log('Створення платежів та нарахувань...');
  await prisma.payment.createMany({
    data: [
      // Квартира 12 (54.80 м²) — все вчасно сплачено за листопад, грудень очікує оплати
      {
        apartmentId: apt12.id,
        userId: kovalchuk.id,
        tariffId: tariffMaintenance.id,
        amount: '520.60',
        period: '2026-11',
        status: PaymentStatus.PAID,
        description: 'Утримання будинку за листопад 2026 (54.80 м² × 9.50 грн)',
        dueDate: new Date('2026-11-20T23:59:59Z'),
        paidAt: new Date('2026-11-14T10:25:00Z'),
      },
      {
        apartmentId: apt12.id,
        userId: kovalchuk.id,
        tariffId: tariffWaste.id,
        amount: '65.00',
        period: '2026-11',
        status: PaymentStatus.PAID,
        description: 'Вивіз побутових відходів за листопад 2026',
        dueDate: new Date('2026-11-20T23:59:59Z'),
        paidAt: new Date('2026-11-14T10:26:00Z'),
      },
      {
        apartmentId: apt12.id,
        userId: kovalchuk.id,
        tariffId: tariffMaintenance.id,
        amount: '520.60',
        period: '2026-12',
        status: PaymentStatus.PENDING,
        description: 'Утримання будинку за грудень 2026 (54.80 м² × 9.50 грн)',
        dueDate: new Date('2026-12-20T23:59:59Z'),
      },

      // Квартира 18 (72.40 м²) — листопад сплачено, ремонтний фонд сплачено, грудень очікує
      {
        apartmentId: apt18.id,
        userId: melnyk.id,
        tariffId: tariffMaintenance.id,
        amount: '687.80',
        period: '2026-11',
        status: PaymentStatus.PAID,
        description: 'Утримання будинку за листопад 2026 (72.40 м² × 9.50 грн)',
        dueDate: new Date('2026-11-20T23:59:59Z'),
        paidAt: new Date('2026-11-18T18:40:00Z'),
      },
      {
        apartmentId: apt18.id,
        userId: melnyk.id,
        tariffId: tariffRepairFund.id,
        amount: '231.68',
        period: '2026-11',
        status: PaymentStatus.PAID,
        description: 'Ремонтний фонд за листопад 2026 (72.40 м² × 3.20 грн)',
        dueDate: new Date('2026-11-20T23:59:59Z'),
        paidAt: new Date('2026-11-18T18:41:00Z'),
      },
      {
        apartmentId: apt18.id,
        userId: melnyk.id,
        tariffId: tariffMaintenance.id,
        amount: '687.80',
        period: '2026-12',
        status: PaymentStatus.PENDING,
        description: 'Утримання будинку за грудень 2026 (72.40 м² × 9.50 грн)',
        dueDate: new Date('2026-12-20T23:59:59Z'),
      },

      // Квартира 24 (38.60 м²) — має прострочений платіж за жовтень та листопад
      {
        apartmentId: apt24.id,
        userId: lysenko.id,
        tariffId: tariffMaintenance.id,
        amount: '366.70',
        period: '2026-10',
        status: PaymentStatus.OVERDUE,
        description: 'Утримання будинку за жовтень 2026 (38.60 м² × 9.50 грн)',
        dueDate: new Date('2026-10-20T23:59:59Z'),
      },
      {
        apartmentId: apt24.id,
        userId: lysenko.id,
        tariffId: tariffMaintenance.id,
        amount: '366.70',
        period: '2026-11',
        status: PaymentStatus.OVERDUE,
        description: 'Утримання будинку за листопад 2026 (38.60 м² × 9.50 грн)',
        dueDate: new Date('2026-11-20T23:59:59Z'),
      },

      // Квартира 35 (56.20 м²) — грудень вже оплачено наперед
      {
        apartmentId: apt35.id,
        userId: bondarenko.id,
        tariffId: tariffMaintenance.id,
        amount: '533.90',
        period: '2026-12',
        status: PaymentStatus.PAID,
        description: 'Утримання будинку за грудень 2026 (56.20 м² × 9.50 грн)',
        dueDate: new Date('2026-12-20T23:59:59Z'),
        paidAt: new Date('2026-12-05T09:12:00Z'),
      },

      // Квартира 47 (76.90 м²) — листопад прострочено, грудень очікує
      {
        apartmentId: apt47.id,
        userId: shevchenko.id,
        tariffId: tariffRepairFund.id,
        amount: '246.08',
        period: '2026-11',
        status: PaymentStatus.OVERDUE,
        description: 'Ремонтний фонд за листопад 2026 (76.90 м² × 3.20 грн)',
        dueDate: new Date('2026-11-20T23:59:59Z'),
      },
      {
        apartmentId: apt47.id,
        userId: shevchenko.id,
        tariffId: tariffMaintenance.id,
        amount: '730.55',
        period: '2026-12',
        status: PaymentStatus.PENDING,
        description: 'Утримання будинку за грудень 2026 (76.90 м² × 9.50 грн)',
        dueDate: new Date('2026-12-20T23:59:59Z'),
      },
    ],
  });

  console.log('Створення заявок мешканців...');
  await prisma.request.createMany({
    data: [
      {
        title: 'Підтікає стояк холодної води у ванній кімнаті',
        description: 'На стику труби стояка холодної води з’явилася волога та краплі. Прошу направити сантехніка для огляду.',
        category: 'Сантехніка',
        status: RequestStatus.IN_PROGRESS,
        priority: RequestPriority.HIGH,
        adminComment: 'Майстра-сантехніка призначено на 16.12 о 11:00, попередньо узгоджено телефоном.',
        authorId: kovalchuk.id,
        apartmentId: apt12.id,
      },
      {
        title: 'Не працює світильник на сходовому майданчику 5-го поверху',
        description: 'У першому під’їзді на 5-му поверсі блимає та гасне LED-світильник біля ліфта.',
        category: 'Електрика',
        status: RequestStatus.RESOLVED,
        priority: RequestPriority.MEDIUM,
        adminComment: 'Електрик замінив драйвер LED-світильника, освітлення відновлено.',
        authorId: melnyk.id,
        apartmentId: apt18.id,
        resolvedAt: new Date('2026-12-12T15:30:00Z'),
      },
      {
        title: 'Сторонній шум під час руху ліфта у 1-му під’їзді',
        description: 'Під час підйому між 4 та 6 поверхами чути металевий скрип у шахті ліфта.',
        category: 'Ліфт',
        status: RequestStatus.NEW,
        priority: RequestPriority.URGENT,
        authorId: lysenko.id,
        apartmentId: apt24.id,
      },
      {
        title: 'Нещільно зачиняються вхідні двері 2-го під’їзду',
        description: 'Доводчик на вхідних дверях ослаб, через що двері не притягуються до магнітного замка домофона.',
        category: 'Благоустрій',
        status: RequestStatus.IN_PROGRESS,
        priority: RequestPriority.MEDIUM,
        adminComment: 'Замовлено регулювання доводчика у сервісної компанії «Домофон-Сервіс».',
        authorId: bondarenko.id,
        apartmentId: apt35.id,
      },
      {
        title: 'Встановлення індивідуального паркувального бар’єра у дворі',
        description: 'Прошу дозволити встановлення замкового паркувального бар’єра навпроти 2-го під’їзду.',
        category: 'Благоустрій',
        status: RequestStatus.REJECTED,
        priority: RequestPriority.LOW,
        adminComment: 'Відповідно до рішення загальних зборів ОСББ прибудинкова парковка є спільною без закріплення індивідуальних місць.',
        authorId: shevchenko.id,
        apartmentId: apt47.id,
        resolvedAt: new Date('2026-12-10T17:00:00Z'),
      },
    ],
  });

  console.log(
    `Готово! Створено: 6 квартир (вкл. вільну кв. ${apt52.number}), 3 тарифи, 1 ADMIN (${admin.email}), 5 RESIDENT, 11 платежів та 5 заявок.`,
  );
}

main()
  .catch((err) => {
    console.error('Помилка під час заповнення БД (seed):', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
