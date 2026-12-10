import { AppError } from '../middleware/error.middleware';

export const createHttpError = (message: string, statusCode: number): AppError => {
  const err: AppError = new Error(message);
  err.statusCode = statusCode;
  return err;
};

export const round2 = (value: number): number => Math.round(value * 100) / 100;

export const formatDateOnly = (date: Date): string => date.toISOString().slice(0, 10);

export const formatDateTime = (date: Date): string =>
  date.toISOString().replace('T', ' ').slice(0, 16);

export const todayDateOnly = (): string => new Date().toISOString().slice(0, 10);

export const apartmentLabel = (apartment: { building: string; number: string }): string =>
  `${apartment.building}, кв. ${apartment.number}`;

export const parsePositiveInt = (value: unknown, fieldLabel: string): number => {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw createHttpError(`Некоректне значення: ${fieldLabel}`, 400);
  }
  return num;
};
