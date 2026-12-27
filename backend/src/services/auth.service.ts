import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { config } from '../config';
import { prisma } from '../config/prisma';
import { Role } from '../generated/prisma/enums';
import { createHttpError, isValidEmail, parsePositiveInt } from '../utils/http';

export interface PublicApartmentSummary {
  id: number;
  number: string;
  entrance: number;
  floor: number;
  area: string;
  roomsCount: number;
}

export interface PublicUser {
  id: number;
  email: string;
  name: string;
  phone: string | null;
  role: Role;
  active: boolean;
  apartmentId: number | null;
  apartment?: PublicApartmentSummary | null;
  createdAt: Date;
}

export interface TokenPayload {
  sub: number;
  role: Role;
}

export interface RegisterInput {
  email?: unknown;
  password?: unknown;
  name?: unknown;
  phone?: unknown;
  apartmentId?: unknown;
}

const USER_WITH_APARTMENT_SELECT = {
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

const toPublicUser = (user: {
  id: number;
  email: string;
  name: string;
  phone: string | null;
  role: Role;
  active: boolean;
  apartmentId: number | null;
  createdAt: Date;
  apartment?: {
    id: number;
    number: string;
    entrance: number;
    floor: number;
    area: { toString(): string };
    roomsCount: number;
  } | null;
}): PublicUser => ({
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
        area: user.apartment.area.toString(),
        roomsCount: user.apartment.roomsCount,
      }
    : null,
  createdAt: user.createdAt,
});

const signUserToken = (user: { id: number; role: Role }): string =>
  jwt.sign(
    { sub: user.id, role: user.role },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn } as SignOptions,
  );

export const registerUser = async (
  input: RegisterInput,
): Promise<{ token: string; user: PublicUser }> => {
  if (typeof input.email !== 'string' || !input.email.trim()) {
    throw createHttpError('Вкажіть email', 400);
  }
  const normalizedEmail = input.email.trim().toLowerCase();
  if (!isValidEmail(normalizedEmail)) {
    throw createHttpError('Некоректний формат email', 400);
  }

  if (typeof input.password !== 'string' || input.password.length < 8) {
    throw createHttpError('Пароль має містити щонайменше 8 символів', 400);
  }

  if (typeof input.name !== 'string' || input.name.trim().length < 2) {
    throw createHttpError("Вкажіть ПІБ користувача (мінімум 2 символи)", 400);
  }
  const trimmedName = input.name.trim();

  let normalizedPhone: string | null = null;
  if (input.phone !== undefined && input.phone !== null && input.phone !== '') {
    if (typeof input.phone !== 'string') {
      throw createHttpError('Некоректний формат телефону', 400);
    }
    normalizedPhone = input.phone.trim();
  }

  let apartmentId: number | null = null;
  if (input.apartmentId !== undefined && input.apartmentId !== null && input.apartmentId !== '') {
    apartmentId = parsePositiveInt(input.apartmentId, 'apartmentId');
    const apartment = await prisma.apartment.findUnique({ where: { id: apartmentId } });
    if (!apartment) {
      throw createHttpError('Вказану квартиру не знайдено', 404);
    }
  }

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    throw createHttpError('Користувач з таким email вже зареєстрований', 409);
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  const created = await prisma.user.create({
    data: {
      email: normalizedEmail,
      passwordHash,
      name: trimmedName,
      phone: normalizedPhone,
      role: Role.RESIDENT,
      active: true,
      apartmentId,
    },
    select: USER_WITH_APARTMENT_SELECT,
  });

  const publicUser = toPublicUser(created);
  const token = signUserToken(publicUser);

  return { token, user: publicUser };
};

export const loginUser = async (
  email: unknown,
  password: unknown,
): Promise<{ token: string; user: PublicUser }> => {
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    throw createHttpError('Вкажіть email та пароль', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: {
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
    },
  });

  if (!user || !user.active) {
    throw createHttpError('Невірний email або пароль', 401);
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw createHttpError('Невірний email або пароль', 401);
  }

  const publicUser = toPublicUser(user);
  const token = signUserToken(publicUser);

  return { token, user: publicUser };
};

export const verifyAuthToken = (token: string): TokenPayload => {
  try {
    const decoded = jwt.verify(token, config.jwt.secret) as unknown as TokenPayload;
    if (!decoded || typeof decoded.sub !== 'number') {
      throw createHttpError('Недійсний токен авторизації', 401);
    }
    return decoded;
  } catch {
    throw createHttpError('Недійсний або прострочений токен авторизації', 401);
  }
};

export const getActiveUserById = async (id: number): Promise<PublicUser | null> => {
  const user = await prisma.user.findUnique({
    where: { id },
    select: USER_WITH_APARTMENT_SELECT,
  });
  if (!user || !user.active) {
    return null;
  }
  return toPublicUser(user);
};
