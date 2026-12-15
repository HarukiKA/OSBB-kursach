import { AppError } from '../middleware/error.middleware';

export const createHttpError = (message: string, statusCode: number): AppError => {
  const err: AppError = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isValidEmail = (value: string): boolean => EMAIL_REGEX.test(value);

export const parsePositiveInt = (value: unknown, fieldLabel: string): number => {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw createHttpError(`Некоректне значення поля "${fieldLabel}"`, 400);
  }
  return num;
};
