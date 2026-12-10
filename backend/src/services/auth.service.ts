import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { config } from '../config';
import { prisma } from '../config/prisma';
import { Role } from '../generated/prisma/enums';
import { AppError } from '../middleware/error.middleware';

export interface PublicUser {
  id: number;
  email: string;
  name: string;
  role: Role;
  active: boolean;
}

export interface TokenPayload {
  sub: number;
  role: Role;
}

const createHttpError = (message: string, statusCode: number): AppError => {
  const err: AppError = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const toPublicUser = (user: {
  id: number;
  email: string;
  name: string;
  role: Role;
  active: boolean;
}): PublicUser => ({
  id: user.id,
  email: user.email,
  name: user.name,
  role: user.role,
  active: user.active,
});

export const loginUser = async (
  email: unknown,
  password: unknown,
): Promise<{ token: string; user: PublicUser }> => {
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    throw createHttpError('Вкажіть email та пароль', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

  if (!user || !user.active) {
    throw createHttpError('Невірний email або пароль', 401);
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw createHttpError('Невірний email або пароль', 401);
  }

  const token = jwt.sign(
    { sub: user.id, role: user.role },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn } as SignOptions,
  );

  return { token, user: toPublicUser(user) };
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
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user || !user.active) {
    return null;
  }
  return toPublicUser(user);
};
