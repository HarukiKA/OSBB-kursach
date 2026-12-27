import { AppError } from '../middleware/error.middleware';

export const createHttpError = (message: string, statusCode: number): AppError => {
  const err: AppError = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DECIMAL_2_REGEX = /^\d+(\.\d{1,2})?$/;
const PERIOD_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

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

export const parsePeriod = (value: unknown, fieldLabel = 'period'): string => {
  if (typeof value !== 'string' || !PERIOD_REGEX.test(value.trim())) {
    throw createHttpError(
      `Некоректний формат поля "${fieldLabel}" (очікується формат YYYY-MM, наприклад 2026-12)`,
      400,
    );
  }
  return value.trim();
};

export const parseOptionalDate = (value: unknown, fieldLabel: string): Date | null => {
  if (value === null || value === '') {
    return null;
  }
  if (typeof value !== 'string' && !(value instanceof Date)) {
    throw createHttpError(`Некоректний формат дати у полі "${fieldLabel}"`, 400);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw createHttpError(`Некоректна дата у полі "${fieldLabel}"`, 400);
  }
  return parsed;
};
