import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { AuthUser } from '../types';
import { badRequest, notFound } from '../utils/errors';
import {
  formatApartmentLabel,
  formatDateOnly,
  isValidDateString,
  optionalString,
  parsePositiveInt,
  parsePositiveNumber,
  round2,
} from '../utils/validation';
import { recordAuditLog } from './audit.service';

export interface PaymentItem {
  id: number;
  apartmentId: number;
  apartment: string;
  date: string;
  amount: number;
  note: string;
}

interface PaymentRow extends RowDataPacket {
  id: number;
  apartment_id: number;
  building: string;
  number: string;
  date: Date | string;
  amount: string | number;
  note: string;
}

interface ApartmentRow extends RowDataPacket {
  id: number;
  building: string;
  number: string;
}

const mapPaymentRow = (row: PaymentRow): PaymentItem => ({
  id: row.id,
  apartmentId: row.apartment_id,
  apartment: formatApartmentLabel(row.building, row.number),
  date: formatDateOnly(row.date),
  amount: round2(Number(row.amount)),
  note: row.note ?? '',
});

export const listOwnerPayments = async (ownerId: number): Promise<PaymentItem[]> => {
  const [rows] = await pool.execute<PaymentRow[]>(
    `
      SELECT p.id, p.apartment_id, a.building, a.number, p.date, p.amount, p.note
      FROM payments p
      INNER JOIN apartments a ON a.id = p.apartment_id
      WHERE a.owner_id = ?
      ORDER BY p.date DESC, p.id DESC
    `,
    [ownerId],
  );
  return rows.map(mapPaymentRow);
};

export const listRecentPayments = async (filters: {
  limit?: unknown;
  apartmentId?: unknown;
}): Promise<PaymentItem[]> => {
  let limit = 20;
  if (filters.limit !== undefined && filters.limit !== '') {
    limit = Math.min(parsePositiveInt(filters.limit, 'limit'), 200);
  }

  const conditions: string[] = [];
  const params: number[] = [];

  if (filters.apartmentId !== undefined && filters.apartmentId !== '') {
    conditions.push('p.apartment_id = ?');
    params.push(parsePositiveInt(filters.apartmentId, 'apartmentId'));
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(limit);

  const [rows] = await pool.query<PaymentRow[]>(
    `
      SELECT p.id, p.apartment_id, a.building, a.number, p.date, p.amount, p.note
      FROM payments p
      INNER JOIN apartments a ON a.id = p.apartment_id
      ${whereClause}
      ORDER BY p.date DESC, p.id DESC
      LIMIT ?
    `,
    params,
  );
  return rows.map(mapPaymentRow);
};

export const createPayment = async (
  actor: AuthUser,
  payload: { apartmentId?: unknown; date?: unknown; amount?: unknown; note?: unknown },
): Promise<PaymentItem> => {
  const apartmentId = parsePositiveInt(payload.apartmentId, 'apartmentId');
  const amount = round2(
    parsePositiveNumber(payload.amount, 'Сума оплати має бути більшою за 0'),
  );
  const date = typeof payload.date === 'string' ? payload.date.trim() : '';
  if (!isValidDateString(date)) {
    throw badRequest('Вкажіть коректну дату оплати у форматі YYYY-MM-DD');
  }
  const note = optionalString(payload.note).slice(0, 500);

  const [apartmentRows] = await pool.execute<ApartmentRow[]>(
    'SELECT id, building, number FROM apartments WHERE id = ? LIMIT 1',
    [apartmentId],
  );
  const apartment = apartmentRows[0];
  if (!apartment) {
    throw notFound('Квартиру не знайдено');
  }

  const [result] = await pool.execute<ResultSetHeader>(
    'INSERT INTO payments (apartment_id, date, amount, note) VALUES (?, ?, ?, ?)',
    [apartmentId, date, amount, note],
  );

  const label = formatApartmentLabel(apartment.building, apartment.number);
  await recordAuditLog(
    actor.id,
    'Зареєстровано оплату',
    `${label}: ${amount.toFixed(2)}`,
  );

  return {
    id: result.insertId,
    apartmentId,
    apartment: label,
    date,
    amount,
    note,
  };
};

