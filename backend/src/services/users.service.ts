import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma';
import { Prisma } from '../generated/prisma/client';
import { Role } from '../generated/prisma/enums';
import { createHttpError, isValidEmail, parsePositiveInt } from '../utils/http';
import { PublicUser } from './auth.service';

export interface UserListFilters {
  role?: unknown;
  apartmentId?: unknown;
  active?: unknown;
  search?: unknown;
}

export interface CreateUserInput {
  email?: unknown;
  password?: unknown;
  name?: unknown;
  phone?: unknown;
  role?: unknown;
  active?: unknown;
  apartmentId?: unknown;
}

export interface UpdateUserInput {
  email?: unknown;
  password?: unknown;
  name?: unknown;
  phone?: unknown;
  role?: unknown;
  active?: unknown;
  apartmentId?: unknown;
}

const PUBLIC_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  phone: true,
  role: true,
  active: true,
  apartmentId: true,
  createdAt: true,
  apartment: {
    select: {
      id: true,
      number: true,
      entrance: true,
      floor: true,
      area: true,
      roomsCount: true,
    },
  },
} as const;

type SelectedUserRow = Prisma.UserGetPayload<{ select: typeof PUBLIC_USER_SELECT }>;

const mapToPublicUser = (user: SelectedUserRow): PublicUser => ({
  id: user.id,
  email: user.email,
  name: user.name,
  phone: user.phone,
  role: user.role,
  active: user.active,
  apartmentId: user.apartmentId,
  apartment: user.apartment
    ? {
        id: user.apartment.id,
        number: user.apartment.number,
        entrance: user.apartment.entrance,
        floor: user.apartment.floor,
        area: user.apartment.area.toFixed(2),
        roomsCount: user.apartment.roomsCount,
      }
    : null,
  createdAt: user.createdAt,
});

const parseRole = (value: unknown): Role => {
  if (value === Role.ADMIN || value === Role.RESIDENT) {
    return value;
  }
  throw createHttpError('Некоректна роль користувача (допустимі: ADMIN, RESIDENT)', 400);
};

const resolveApartmentId = async (value: unknown): Promise<number | null> => {
  if (value === null || value === '') {
    return null;
  }
  const apartmentId = parsePositiveInt(value, 'apartmentId');
  const apartment = await prisma.apartment.findUnique({ where: { id: apartmentId } });
  if (!apartment) {
    throw createHttpError(`Квартиру з ID ${apartmentId} не знайдено`, 404);
  }
  return apartmentId;
};

export const listUsers = async (filters: UserListFilters): Promise<PublicUser[]> => {
  const where: Prisma.UserWhereInput = {};

  if (filters.role !== undefined && filters.role !== '') {
    where.role = parseRole(filters.role);
  }

  if (filters.active !== undefined && filters.active !== '') {
    if (filters.active === 'true' || filters.active === true) {
      where.active = true;
    } else if (filters.active === 'false' || filters.active === false) {
      where.active = false;
    } else {
      throw createHttpError('Параметр active має бути true або false', 400);
    }
  }

  if (filters.apartmentId !== undefined && filters.apartmentId !== '') {
    if (filters.apartmentId === 'null' || filters.apartmentId === 'unassigned') {
      where.apartmentId = null;
    } else {
      where.apartmentId = parsePositiveInt(filters.apartmentId, 'apartmentId');
    }
  }

  if (typeof filters.search === 'string' && filters.search.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { name: { contains: q } },
      { email: { contains: q } },
      { phone: { contains: q } },
    ];
  }

  const users = await prisma.user.findMany({
    where,
    select: PUBLIC_USER_SELECT,
    orderBy: { id: 'asc' },
  });

  return users.map(mapToPublicUser);
};

export const getUserById = async (actor: PublicUser, targetId: number): Promise<PublicUser> => {
  if (actor.role !== Role.ADMIN && actor.id !== targetId) {
    throw createHttpError('Доступ до даних іншого користувача заборонено', 403);
  }

  const user = await prisma.user.findUnique({
    where: { id: targetId },
    select: PUBLIC_USER_SELECT,
  });

  if (!user) {
    throw createHttpError(`Користувача з ID ${targetId} не знайдено`, 404);
  }

  return mapToPublicUser(user);
};

export const createUser = async (input: CreateUserInput): Promise<PublicUser> => {
  if (typeof input.email !== 'string' || !input.email.trim()) {
    throw createHttpError('Вкажіть email користувача', 400);
  }
  const normalizedEmail = input.email.trim().toLowerCase();
  if (!isValidEmail(normalizedEmail)) {
    throw createHttpError('Некоректний формат email', 400);
  }

  if (typeof input.password !== 'string' || input.password.length < 8) {
    throw createHttpError('Пароль має містити щонайменше 8 символів', 400);
  }

  if (typeof input.name !== 'string' || input.name.trim().length < 2) {
    throw createHttpError('Вкажіть ПІБ користувача (мінімум 2 символи)', 400);
  }
  const trimmedName = input.name.trim();

  let normalizedPhone: string | null = null;
  if (input.phone !== undefined && input.phone !== null && input.phone !== '') {
    if (typeof input.phone !== 'string') {
      throw createHttpError('Некоректний формат телефону', 400);
    }
    normalizedPhone = input.phone.trim();
  }

  const role = input.role !== undefined ? parseRole(input.role) : Role.RESIDENT;

  let active = true;
  if (input.active !== undefined) {
    if (typeof input.active !== 'boolean') {
      throw createHttpError('Поле active має бути логічним значенням (boolean)', 400);
    }
    active = input.active;
  }

  const apartmentId =
    input.apartmentId !== undefined ? await resolveApartmentId(input.apartmentId) : null;

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    throw createHttpError('Користувач з таким email вже існує', 409);
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  const created = await prisma.user.create({
    data: {
      email: normalizedEmail,
      passwordHash,
      name: trimmedName,
      phone: normalizedPhone,
      role,
      active,
      apartmentId,
    },
    select: PUBLIC_USER_SELECT,
  });

  return mapToPublicUser(created);
};

export const updateUser = async (
  actor: PublicUser,
  targetId: number,
  input: UpdateUserInput,
): Promise<PublicUser> => {
  if (actor.role !== Role.ADMIN && actor.id !== targetId) {
    throw createHttpError('Доступ до редагування іншого користувача заборонено', 403);
  }

  if (
    actor.role === Role.RESIDENT &&
    (input.role !== undefined || input.active !== undefined || input.apartmentId !== undefined)
  ) {
    throw createHttpError(
      'Мешканець не може змінювати роль, статус активності або прив’язку до квартири',
      403,
    );
  }

  const existing = await prisma.user.findUnique({ where: { id: targetId } });
  if (!existing) {
    throw createHttpError(`Користувача з ID ${targetId} не знайдено`, 404);
  }

  if (actor.id === targetId && actor.role === Role.ADMIN) {
    if (input.active === false) {
      throw createHttpError('Адміністратор не може деактивувати власний обліковий запис', 400);
    }
    if (input.role !== undefined && input.role !== Role.ADMIN) {
      throw createHttpError('Адміністратор не може зняти з себе роль ADMIN', 400);
    }
  }

  const data: Prisma.UserUncheckedUpdateInput = {};

  if (input.email !== undefined) {
    if (typeof input.email !== 'string' || !input.email.trim()) {
      throw createHttpError('Email не може бути порожнім', 400);
    }
    const normalizedEmail = input.email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      throw createHttpError('Некоректний формат email', 400);
    }
    if (normalizedEmail !== existing.email) {
      const conflict = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (conflict) {
        throw createHttpError('Користувач з таким email вже існує', 409);
      }
      data.email = normalizedEmail;
    }
  }

  if (input.name !== undefined) {
    if (typeof input.name !== 'string' || input.name.trim().length < 2) {
      throw createHttpError('ПІБ має містити щонайменше 2 символи', 400);
    }
    data.name = input.name.trim();
  }

  if (input.phone !== undefined) {
    if (input.phone === null || input.phone === '') {
      data.phone = null;
    } else if (typeof input.phone === 'string') {
      data.phone = input.phone.trim();
    } else {
      throw createHttpError('Некоректний формат телефону', 400);
    }
  }

  if (input.password !== undefined && input.password !== '') {
    if (typeof input.password !== 'string' || input.password.length < 8) {
      throw createHttpError('Новий пароль має містити щонайменше 8 символів', 400);
    }
    data.passwordHash = await bcrypt.hash(input.password, 10);
  }

  if (input.role !== undefined) {
    data.role = parseRole(input.role);
  }

  if (input.active !== undefined) {
    if (typeof input.active !== 'boolean') {
      throw createHttpError('Поле active має бути логічним значенням (boolean)', 400);
    }
    data.active = input.active;
  }

  if (input.apartmentId !== undefined) {
    data.apartmentId = await resolveApartmentId(input.apartmentId);
  }

  const updated = await prisma.user.update({
    where: { id: targetId },
    data,
    select: PUBLIC_USER_SELECT,
  });

  return mapToPublicUser(updated);
};

export const deleteUser = async (actor: PublicUser, targetId: number): Promise<void> => {
  if (actor.id === targetId) {
    throw createHttpError('Неможливо видалити власний обліковий запис', 400);
  }

  const existing = await prisma.user.findUnique({ where: { id: targetId } });
  if (!existing) {
    throw createHttpError(`Користувача з ID ${targetId} не знайдено`, 404);
  }

  await prisma.user.delete({ where: { id: targetId } });
};
