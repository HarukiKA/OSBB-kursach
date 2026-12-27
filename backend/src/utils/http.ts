import { AppError } from '../middleware/error.middleware';

export const createHttpError = (message: string, statusCode: number): AppError => {
  const err: AppError = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DECIMAL_2_REGEX = /^\d+(\.\d{1,2})?$/;

export const isValidEmail = (value: string): boolean => EMAIL_REGEX.test(value);

export const parsePositiveInt = (value: unknown, fieldLabel: string): number => {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw createHttpError(`Некоректне значення поля "${fieldLabel}" (очікується ціле додатне число)`, 400);
  }
  return num;
};

export const parsePositiveDecimalString = (value: unknown, fieldLabel: string): string => {
  if (value === null || value === undefined || value === '') {
    throw createHttpError(`Поле "${fieldLabel}" є обов’язковим`, 400);
  }
  const raw = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';
  if (!DECIMAL_2_REGEX.test(raw)) {
    throw createHttpError(
      `Некоректне значення поля "${fieldLabel}" (очікується додатне число з точністю до 2 знаків після коми)`,
      400,
    );
  }
  const numeric = Number(raw);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    throw createHttpError(`Значення поля "${fieldLabel}" має бути більшим за 0`, 400);
  }
  return numeric.toFixed(2);
};
