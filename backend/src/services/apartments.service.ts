import { prisma } from '../config/prisma';
import { Prisma } from '../generated/prisma/client';
import { Role } from '../generated/prisma/enums';
import {
  createHttpError,
  parsePositiveDecimalString,
  parsePositiveInt,
} from '../utils/http';
import { PublicUser } from './auth.service';

export interface ApartmentResidentDto {
  id: number;
  email: string;
  name: string;
  phone: string | null;
  role: Role;
  active: boolean;
}

export interface ApartmentDto {
  id: number;
  number: string;
  entrance: number;
  floor: number;
  area: string;
  roomsCount: number;
  residents: ApartmentResidentDto[];
  counts: {
    residents: number;
    payments: number;
    requests: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface ApartmentListFilters {
  entrance?: unknown;
  vacant?: unknown;
  search?: unknown;
}

export interface CreateApartmentInput {
  number?: unknown;
  entrance?: unknown;
  floor?: unknown;
  area?: unknown;
  roomsCount?: unknown;
  residentIds?: unknown;
}

export interface UpdateApartmentInput {
  number?: unknown;
  entrance?: unknown;
  floor?: unknown;
  area?: unknown;
  roomsCount?: unknown;
  residentIds?: unknown;
}

const APARTMENT_DETAIL_SELECT = {
  id: true,
  number: true,
  entrance: true,
  floor: true,
  area: true,
  roomsCount: true,
  createdAt: true,
  updatedAt: true,
  residents: {
    select: {
      id: true,
      email: true,
      name: true,
      phone: true,
      role: true,
      active: true,
    },
    orderBy: { id: 'asc' },
  },
  _count: {
    select: {
      residents: true,
      payments: true,
      requests: true,
    },
  },
} as const;

type SelectedApartmentRow = Prisma.ApartmentGetPayload<{
  select: typeof APARTMENT_DETAIL_SELECT;
}>;

const mapToApartmentDto = (row: SelectedApartmentRow): ApartmentDto => ({
  id: row.id,
  number: row.number,
  entrance: row.entrance,
  floor: row.floor,
  area: row.area.toFixed(2),
  roomsCount: row.roomsCount,
  residents: row.residents,
  counts: {
    residents: row._count.residents,
    payments: row._count.payments,
    requests: row._count.requests,
  },
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

const parseAndVerifyResidentIds = async (rawIds: unknown): Promise<number[]> => {
  if (!Array.isArray(rawIds)) {
    throw createHttpError('Поле residentIds має бути масивом ID користувачів', 400);
  }
  const uniqueIds = Array.from(
    new Set(rawIds.map((item) => parsePositiveInt(item, 'residentIds[]'))),
  );

  if (uniqueIds.length > 0) {
    const foundUsers = await prisma.user.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true },
    });
    if (foundUsers.length !== uniqueIds.length) {
      const foundSet = new Set(foundUsers.map((u) => u.id));
      const missing = uniqueIds.filter((id) => !foundSet.has(id));
      throw createHttpError(`Користувачів з ID [${missing.join(', ')}] не знайдено`, 404);
    }
  }

  return uniqueIds;
};

export const listApartments = async (
  actor: PublicUser,
  filters: ApartmentListFilters,
): Promise<ApartmentDto[]> => {
  if (actor.role === Role.RESIDENT) {
    if (!actor.apartmentId) {
      return [];
    }
    const ownApartment = await prisma.apartment.findUnique({
      where: { id: actor.apartmentId },
      select: APARTMENT_DETAIL_SELECT,
    });
    return ownApartment ? [mapToApartmentDto(ownApartment)] : [];
  }

  const where: Prisma.ApartmentWhereInput = {};

  if (filters.entrance !== undefined && filters.entrance !== '') {
    where.entrance = parsePositiveInt(filters.entrance, 'entrance');
  }

  if (filters.vacant !== undefined && filters.vacant !== '') {
    if (filters.vacant === 'true' || filters.vacant === true) {
      where.residents = { none: {} };
    } else if (filters.vacant === 'false' || filters.vacant === false) {
      where.residents = { some: {} };
    } else {
      throw createHttpError('Параметр vacant має бути true або false', 400);
    }
  }

  if (typeof filters.search === 'string' && filters.search.trim()) {
    where.number = { contains: filters.search.trim() };
  }

  const rows = await prisma.apartment.findMany({
    where,
    select: APARTMENT_DETAIL_SELECT,
    orderBy: [{ entrance: 'asc' }, { floor: 'asc' }, { id: 'asc' }],
  });

  return rows.map(mapToApartmentDto);
};

export const getApartmentById = async (
  actor: PublicUser,
  apartmentId: number,
): Promise<ApartmentDto> => {
  if (actor.role === Role.RESIDENT && actor.apartmentId !== apartmentId) {
    throw createHttpError('Доступ до даних чужої квартири заборонено', 403);
  }

  const row = await prisma.apartment.findUnique({
    where: { id: apartmentId },
    select: APARTMENT_DETAIL_SELECT,
  });

  if (!row) {
    throw createHttpError(`Квартиру з ID ${apartmentId} не знайдено`, 404);
  }

  return mapToApartmentDto(row);
};

export const createApartment = async (input: CreateApartmentInput): Promise<ApartmentDto> => {
  if (typeof input.number !== 'string' || !input.number.trim()) {
    throw createHttpError('Вкажіть номер квартири', 400);
  }
  const normalizedNumber = input.number.trim();

  const entrance =
    input.entrance !== undefined ? parsePositiveInt(input.entrance, 'entrance') : 1;
  const floor = parsePositiveInt(input.floor, 'floor');
  const area = parsePositiveDecimalString(input.area, 'area');
  const roomsCount =
    input.roomsCount !== undefined ? parsePositiveInt(input.roomsCount, 'roomsCount') : 1;

  const residentIds =
    input.residentIds !== undefined ? await parseAndVerifyResidentIds(input.residentIds) : [];

  const duplicate = await prisma.apartment.findUnique({ where: { number: normalizedNumber } });
  if (duplicate) {
    throw createHttpError(`Квартира №${normalizedNumber} вже існує`, 409);
  }

  const created = await prisma.$transaction(async (tx) => {
    const apt = await tx.apartment.create({
      data: {
        number: normalizedNumber,
        entrance,
        floor,
        area,
        roomsCount,
      },
    });

    if (residentIds.length > 0) {
      await tx.user.updateMany({
        where: { id: { in: residentIds } },
        data: { apartmentId: apt.id },
      });
    }

    return tx.apartment.findUniqueOrThrow({
      where: { id: apt.id },
      select: APARTMENT_DETAIL_SELECT,
    });
  });

  return mapToApartmentDto(created);
};

export const updateApartment = async (
  apartmentId: number,
  input: UpdateApartmentInput,
): Promise<ApartmentDto> => {
  const existing = await prisma.apartment.findUnique({ where: { id: apartmentId } });
  if (!existing) {
    throw createHttpError(`Квартиру з ID ${apartmentId} не знайдено`, 404);
  }

  const data: Prisma.ApartmentUpdateInput = {};

  if (input.number !== undefined) {
    if (typeof input.number !== 'string' || !input.number.trim()) {
      throw createHttpError('Номер квартири не може бути порожнім', 400);
    }
    const normalizedNumber = input.number.trim();
    if (normalizedNumber !== existing.number) {
      const duplicate = await prisma.apartment.findUnique({
        where: { number: normalizedNumber },
      });
      if (duplicate) {
        throw createHttpError(`Квартира №${normalizedNumber} вже існує`, 409);
      }
      data.number = normalizedNumber;
    }
  }

  if (input.entrance !== undefined) {
    data.entrance = parsePositiveInt(input.entrance, 'entrance');
  }

  if (input.floor !== undefined) {
    data.floor = parsePositiveInt(input.floor, 'floor');
  }

  if (input.area !== undefined) {
    data.area = parsePositiveDecimalString(input.area, 'area');
  }

  if (input.roomsCount !== undefined) {
    data.roomsCount = parsePositiveInt(input.roomsCount, 'roomsCount');
  }

  const residentIds =
    input.residentIds !== undefined
      ? await parseAndVerifyResidentIds(input.residentIds)
      : undefined;

  const updated = await prisma.$transaction(async (tx) => {
    if (Object.keys(data).length > 0) {
      await tx.apartment.update({
        where: { id: apartmentId },
        data,
      });
    }

    if (residentIds !== undefined) {
      await tx.user.updateMany({
        where: {
          apartmentId,
          ...(residentIds.length > 0 ? { id: { notIn: residentIds } } : {}),
        },
        data: { apartmentId: null },
      });

      if (residentIds.length > 0) {
        await tx.user.updateMany({
          where: { id: { in: residentIds } },
          data: { apartmentId },
        });
      }
    }

    return tx.apartment.findUniqueOrThrow({
      where: { id: apartmentId },
      select: APARTMENT_DETAIL_SELECT,
    });
  });

  return mapToApartmentDto(updated);
};
