import { badRequest } from './errors';

export const round2 = (value: number): number => Math.round(value * 100) / 100;

export const todayDateString = (): string => new Date().toISOString().slice(0, 10);

export const formatDateOnly = (value: Date | string): string => {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
};

export const formatDateTime = (value: Date | string): string => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }
  return date.toISOString().replace('T', ' ').slice(0, 16);
};

export const formatApartmentLabel = (building: string, number: string): string =>
  `${building}, кв. ${number}`;

export const parsePositiveInt = (
  value: unknown,
  fieldName = 'id',
): number => {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw badRequest(`Некоректне значення поля "${fieldName}"`);
  }
  return parsed;
};

export const parsePositiveNumber = (
  value: unknown,
  errorMessage: string,
): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw badRequest(errorMessage);
  }
  return parsed;
};

export const requireString = (
  value: unknown,
  errorMessage: string,
  minLength = 1,
): string => {
  if (typeof value !== 'string') {
    throw badRequest(errorMessage);
  }
  const trimmed = value.trim();
  if (trimmed.length < minLength) {
    throw badRequest(errorMessage);
  }
  return trimmed;
};

export const optionalString = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

export const isValidDateString = (value: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

export const isValidMonthString = (value: string): boolean =>
  /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

