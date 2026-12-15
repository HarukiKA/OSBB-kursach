import { prisma } from '../config/prisma';
import { Prisma } from '../generated/prisma/client';
import {
  PaymentStatus,
  RequestPriority,
  RequestStatus,
  Role,
} from '../generated/prisma/enums';
import { PublicUser } from './auth.service';

export interface AdminDashboardDto {
  overview: {
    totalUsers: number;
    activeResidents: number;
    totalApartments: number;
    occupiedApartments: number;
    vacantApartments: number;
    totalArea: string;
    activeTariffs: number;
  };
  finances: {
    totalBilled: string;
    totalPaid: string;
    totalPending: string;
    totalOverdue: string;
    totalUnpaidDebt: string;
    collectionRatePercent: number;
    paymentsCount: {
      total: number;
      paid: number;
      pending: number;
      overdue: number;
      cancelled: number;
    };
    debtors: Array<{
      apartmentId: number;
      apartmentNumber: string;
      entrance: number;
      floor: number;
      overdueAmount: string;
      pendingAmount: string;
      residents: Array<{
        id: number;
        name: string;
        email: string;
        phone: string | null;
      }>;
    }>;
  };
  requests: {
    counts: {
      total: number;
      new: number;
      inProgress: number;
      resolved: number;
      rejected: number;
      urgentOpen: number;
    };
    recentRequests: Array<{
      id: number;
      title: string;
      category: string;
      status: RequestStatus;
      priority: RequestPriority;
      createdAt: Date;
      apartmentNumber: string | null;
      authorName: string;
    }>;
  };
  recentPayments: Array<{
    id: number;
    amount: string;
    period: string;
    status: PaymentStatus;
    paidAt: Date | null;
    createdAt: Date;
    apartmentNumber: string;
    tariffName: string | null;
  }>;
}

export interface ResidentDashboardDto {
  profile: {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    apartment: {
      id: number;
      number: string;
      entrance: number;
      floor: number;
      area: string;
      roomsCount: number;
    } | null;
  };
  finances: {
    totalPaid: string;
    pendingToPay: string;
    overdueDebt: string;
    totalDueNow: string;
    unpaidBills: Array<{
      id: number;
      amount: string;
      period: string;
      status: PaymentStatus;
      description: string | null;
      dueDate: Date | null;
      tariffName: string | null;
    }>;
    recentPayments: Array<{
      id: number;
      amount: string;
      period: string;
      status: PaymentStatus;
      description: string | null;
      paidAt: Date | null;
      createdAt: Date;
      tariffName: string | null;
    }>;
  };
  requests: {
    counts: {
      total: number;
      new: number;
      inProgress: number;
      resolved: number;
      rejected: number;
    };
    recentRequests: Array<{
      id: number;
      title: string;
      category: string;
      status: RequestStatus;
      priority: RequestPriority;
      adminComment: string | null;
      createdAt: Date;
      resolvedAt: Date | null;
    }>;
  };
  activeTariffs: Array<{
    id: number;
    name: string;
    unit: string;
    rate: string;
  }>;
}

const buildAdminDashboard = async (): Promise<AdminDashboardDto> => {
  const [
    totalUsers,
    activeResidents,
    apartments,
    activeTariffs,
    allPayments,
    allRequests,
    recentRequestsRows,
    recentPaymentsRows,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: Role.RESIDENT, active: true } }),
    prisma.apartment.findMany({
      select: {
        id: true,
        number: true,
        entrance: true,
        floor: true,
        area: true,
        residents: {
          select: { id: true, name: true, email: true, phone: true },
          orderBy: { id: 'asc' },
        },
      },
      orderBy: { id: 'asc' },
    }),
    prisma.tariff.count({ where: { active: true } }),
    prisma.payment.findMany({
      select: {
        id: true,
        apartmentId: true,
        amount: true,
        status: true,
      },
    }),
    prisma.request.findMany({
      select: {
        status: true,
        priority: true,
      },
    }),
    prisma.request.findMany({
      take: 5,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        title: true,
        category: true,
        status: true,
        priority: true,
        createdAt: true,
        apartment: { select: { number: true } },
        author: { select: { name: true } },
      },
    }),
    prisma.payment.findMany({
      take: 5,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        amount: true,
        period: true,
        status: true,
        paidAt: true,
        createdAt: true,
        apartment: { select: { number: true } },
        tariff: { select: { name: true } },
      },
    }),
  ]);

  let totalArea = new Prisma.Decimal(0);
  let occupiedApartments = 0;
  for (const apt of apartments) {
    totalArea = totalArea.add(apt.area);
    if (apt.residents.length > 0) {
      occupiedApartments += 1;
    }
  }

  let totalBilled = new Prisma.Decimal(0);
  let totalPaid = new Prisma.Decimal(0);
  let totalPending = new Prisma.Decimal(0);
  let totalOverdue = new Prisma.Decimal(0);
  const paymentsCount = { total: allPayments.length, paid: 0, pending: 0, overdue: 0, cancelled: 0 };

  const aptDebtMap = new Map<
    number,
    { overdue: Prisma.Decimal; pending: Prisma.Decimal }
  >();

  for (const p of allPayments) {
    if (p.status === PaymentStatus.CANCELLED) {
      paymentsCount.cancelled += 1;
      continue;
    }
    totalBilled = totalBilled.add(p.amount);

    if (p.status === PaymentStatus.PAID) {
      paymentsCount.paid += 1;
      totalPaid = totalPaid.add(p.amount);
    } else if (p.status === PaymentStatus.PENDING) {
      paymentsCount.pending += 1;
      totalPending = totalPending.add(p.amount);
      const entry = aptDebtMap.get(p.apartmentId) ?? {
        overdue: new Prisma.Decimal(0),
        pending: new Prisma.Decimal(0),
      };
      entry.pending = entry.pending.add(p.amount);
      aptDebtMap.set(p.apartmentId, entry);
    } else if (p.status === PaymentStatus.OVERDUE) {
      paymentsCount.overdue += 1;
      totalOverdue = totalOverdue.add(p.amount);
      const entry = aptDebtMap.get(p.apartmentId) ?? {
        overdue: new Prisma.Decimal(0),
        pending: new Prisma.Decimal(0),
      };
      entry.overdue = entry.overdue.add(p.amount);
      aptDebtMap.set(p.apartmentId, entry);
    }
  }

  const totalUnpaidDebt = totalPending.add(totalOverdue);
  const collectionRatePercent = totalBilled.gt(0)
    ? Number(totalPaid.mul(100).div(totalBilled).toDecimalPlaces(2).toString())
    : 100;

  const aptLookup = new Map(apartments.map((a) => [a.id, a]));
  const debtors = Array.from(aptDebtMap.entries())
    .filter(([, debt]) => debt.overdue.gt(0))
    .sort(([, a], [, b]) => b.overdue.cmp(a.overdue))
    .map(([apartmentId, debt]) => {
      const apt = aptLookup.get(apartmentId)!;
      return {
        apartmentId,
        apartmentNumber: apt.number,
        entrance: apt.entrance,
        floor: apt.floor,
        overdueAmount: debt.overdue.toFixed(2),
        pendingAmount: debt.pending.toFixed(2),
        residents: apt.residents,
      };
    });

  const reqCounts = {
    total: allRequests.length,
    new: 0,
    inProgress: 0,
    resolved: 0,
    rejected: 0,
    urgentOpen: 0,
  };

  for (const r of allRequests) {
    if (r.status === RequestStatus.NEW) reqCounts.new += 1;
    else if (r.status === RequestStatus.IN_PROGRESS) reqCounts.inProgress += 1;
    else if (r.status === RequestStatus.RESOLVED) reqCounts.resolved += 1;
    else if (r.status === RequestStatus.REJECTED) reqCounts.rejected += 1;

    if (
      r.priority === RequestPriority.URGENT &&
      (r.status === RequestStatus.NEW || r.status === RequestStatus.IN_PROGRESS)
    ) {
      reqCounts.urgentOpen += 1;
    }
  }

  return {
    overview: {
      totalUsers,
      activeResidents,
      totalApartments: apartments.length,
      occupiedApartments,
      vacantApartments: apartments.length - occupiedApartments,
      totalArea: totalArea.toFixed(2),
      activeTariffs,
    },
    finances: {
      totalBilled: totalBilled.toFixed(2),
      totalPaid: totalPaid.toFixed(2),
      totalPending: totalPending.toFixed(2),
      totalOverdue: totalOverdue.toFixed(2),
      totalUnpaidDebt: totalUnpaidDebt.toFixed(2),
      collectionRatePercent,
      paymentsCount,
      debtors,
    },
    requests: {
      counts: reqCounts,
      recentRequests: recentRequestsRows.map((r) => ({
        id: r.id,
        title: r.title,
        category: r.category,
        status: r.status,
        priority: r.priority,
        createdAt: r.createdAt,
        apartmentNumber: r.apartment?.number ?? null,
        authorName: r.author.name,
      })),
    },
    recentPayments: recentPaymentsRows.map((p) => ({
      id: p.id,
      amount: p.amount.toFixed(2),
      period: p.period,
      status: p.status,
      paidAt: p.paidAt,
      createdAt: p.createdAt,
      apartmentNumber: p.apartment.number,
      tariffName: p.tariff?.name ?? null,
    })),
  };
};

const buildResidentDashboard = async (actor: PublicUser): Promise<ResidentDashboardDto> => {
  const paymentWhere: Prisma.PaymentWhereInput = actor.apartmentId
    ? { apartmentId: actor.apartmentId }
    : { userId: actor.id };

  const [apartment, ownPayments, ownRequests, activeTariffs] = await Promise.all([
    actor.apartmentId
      ? prisma.apartment.findUnique({
          where: { id: actor.apartmentId },
          select: {
            id: true,
            number: true,
            entrance: true,
            floor: true,
            area: true,
            roomsCount: true,
          },
        })
      : Promise.resolve(null),
    prisma.payment.findMany({
      where: paymentWhere,
      orderBy: [{ period: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        amount: true,
        period: true,
        status: true,
        description: true,
        dueDate: true,
        paidAt: true,
        createdAt: true,
        tariff: { select: { name: true } },
      },
    }),
    prisma.request.findMany({
      where: { authorId: actor.id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        title: true,
        category: true,
        status: true,
        priority: true,
        adminComment: true,
        createdAt: true,
        resolvedAt: true,
      },
    }),
    prisma.tariff.findMany({
      where: { active: true },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        name: true,
        unit: true,
        rate: true,
      },
    }),
  ]);

  let totalPaid = new Prisma.Decimal(0);
  let pendingToPay = new Prisma.Decimal(0);
  let overdueDebt = new Prisma.Decimal(0);

  for (const p of ownPayments) {
    if (p.status === PaymentStatus.PAID) {
      totalPaid = totalPaid.add(p.amount);
    } else if (p.status === PaymentStatus.PENDING) {
      pendingToPay = pendingToPay.add(p.amount);
    } else if (p.status === PaymentStatus.OVERDUE) {
      overdueDebt = overdueDebt.add(p.amount);
    }
  }

  const totalDueNow = pendingToPay.add(overdueDebt);

  const unpaidBills = ownPayments
    .filter((p) => p.status === PaymentStatus.OVERDUE || p.status === PaymentStatus.PENDING)
    .map((p) => ({
      id: p.id,
      amount: p.amount.toFixed(2),
      period: p.period,
      status: p.status,
      description: p.description,
      dueDate: p.dueDate,
      tariffName: p.tariff?.name ?? null,
    }));

  const reqCounts = {
    total: ownRequests.length,
    new: 0,
    inProgress: 0,
    resolved: 0,
    rejected: 0,
  };
  for (const r of ownRequests) {
    if (r.status === RequestStatus.NEW) reqCounts.new += 1;
    else if (r.status === RequestStatus.IN_PROGRESS) reqCounts.inProgress += 1;
    else if (r.status === RequestStatus.RESOLVED) reqCounts.resolved += 1;
    else if (r.status === RequestStatus.REJECTED) reqCounts.rejected += 1;
  }

  return {
    profile: {
      id: actor.id,
      name: actor.name,
      email: actor.email,
      phone: actor.phone,
      apartment: apartment
        ? {
            id: apartment.id,
            number: apartment.number,
            entrance: apartment.entrance,
            floor: apartment.floor,
            area: apartment.area.toFixed(2),
            roomsCount: apartment.roomsCount,
          }
        : null,
    },
    finances: {
      totalPaid: totalPaid.toFixed(2),
      pendingToPay: pendingToPay.toFixed(2),
      overdueDebt: overdueDebt.toFixed(2),
      totalDueNow: totalDueNow.toFixed(2),
      unpaidBills,
      recentPayments: ownPayments.slice(0, 5).map((p) => ({
        id: p.id,
        amount: p.amount.toFixed(2),
        period: p.period,
        status: p.status,
        description: p.description,
        paidAt: p.paidAt,
        createdAt: p.createdAt,
        tariffName: p.tariff?.name ?? null,
      })),
    },
    requests: {
      counts: reqCounts,
      recentRequests: ownRequests.slice(0, 5),
    },
    activeTariffs: activeTariffs.map((t) => ({
      id: t.id,
      name: t.name,
      unit: t.unit,
      rate: t.rate.toFixed(2),
    })),
  };
};

export const getDashboardForUser = async (
  actor: PublicUser,
): Promise<
  | { role: typeof Role.ADMIN; dashboard: AdminDashboardDto }
  | { role: typeof Role.RESIDENT; dashboard: ResidentDashboardDto }
> => {
  if (actor.role === Role.ADMIN) {
    return {
      role: Role.ADMIN,
      dashboard: await buildAdminDashboard(),
    };
  }

  return {
    role: Role.RESIDENT,
    dashboard: await buildResidentDashboard(actor),
  };
};
