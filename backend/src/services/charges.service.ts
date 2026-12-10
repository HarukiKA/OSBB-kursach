import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { AuthUser, ChargeMethod } from '../types';
import { badRequest, notFound } from '../utils/errors';
import {
  formatApartmentLabel,
  formatDateOnly,
  isValidMonthString,
  parsePositiveInt,
  round2,
} from '../utils/validation';
import { recordAuditLog } from './audit.service';

export interface ChargeItem {
  id: number;
  apartmentId: number;
  apartment: string;
  typeId: number;
  type: string;
  month: string;
  amount: number;
}

interface ChargeRow extends RowDataPacket {
  id: number;
  apartment_id: number;
  building: string;
  number: string;
  type_id: number;
  type_name: string;
  month: Date | string;
  amount: string | number;
}

interface ChargeTypeRow extends RowDataPacket {
  id: number;
  name: string;
  method: ChargeMethod;
  rate: string | number;
}

interface ApartmentAreaRow extends RowDataPacket {
  id: number;
  area: string | number;
}

const mapChargeRow = (row: ChargeRow): ChargeItem => ({
  id: row.id,
  apartmentId: row.apartment_id,
  apartment: formatApartmentLabel(row.building, row.number),
  typeId: row.type_id,
  type: row.type_name,
  month: formatDateOnly(row.month),
  amount: round2(Number(row.amount)),
});

export const listOwnerCharges = async (
  ownerId: number,
  monthRaw?: unknown,
): Promise<ChargeItem[]> => {
  const params: Array<number | string> = [ownerId];
  let monthFilter = '';

  if (typeof monthRaw === 'string' && monthRaw.trim() !== '') {
    const normalized = monthRaw.trim().slice(0, 7);
    if (!isValidMonthString(normalized)) {
      throw badRequest('Некоректний формат місяця (очікується YYYY-MM)');
    }
    monthFilter = 'AND c.month = ?';
    params.push(`${normalized}-01`);
  }

  const [rows] = await pool.execute<ChargeRow[]>(
    `
      SELECT
        c.id,
        c.apartment_id,
        a.building,
        a.number,
        c.type_id,
        ct.name AS type_name,
        c.month,
        c.amount
      FROM charges c
      INNER JOIN apartments a ON a.id = c.apartment_id
      INNER JOIN charge_types ct ON ct.id = c.type_id
      WHERE a.owner_id = ? ${monthFilter}
      ORDER BY c.month DESC, c.id DESC
    `,
    params,
  );

  return rows.map(mapChargeRow);
};

export const listAllCharges = async (filters: {
  month?: unknown;
  apartmentId?: unknown;
}): Promise<ChargeItem[]> => {
  const conditions: string[] = [];
  const params: Array<number | string> = [];

  if (typeof filters.month === 'string' && filters.month.trim() !== '') {
    const normalized = filters.month.trim().slice(0, 7);
    if (!isValidMonthString(normalized)) {
      throw badRequest('Некоректний формат місяця (очікується YYYY-MM)');
    }
    conditions.push('c.month = ?');
    params.push(`${normalized}-01`);
  }

  if (filters.apartmentId !== undefined && filters.apartmentId !== '') {
    conditions.push('c.apartment_id = ?');
    params.push(parsePositiveInt(filters.apartmentId, 'apartmentId'));
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.execute<ChargeRow[]>(
    `
      SELECT
        c.id,
        c.apartment_id,
        a.building,
        a.number,
        c.type_id,
        ct.name AS type_name,
        c.month,
        c.amount
      FROM charges c
      INNER JOIN apartments a ON a.id = c.apartment_id
      INNER JOIN charge_types ct ON ct.id = c.type_id
      ${whereClause}
      ORDER BY c.month DESC, c.id DESC
    `,
    params,
  );

  return rows.map(mapChargeRow);
};

export const generateMonthlyCharges = async (
  actor: AuthUser,
  rawTypeId: unknown,
  rawMonth: unknown,
): Promise<{ created: number; month: string; typeId: number }> => {
  const typeId = parsePositiveInt(rawTypeId, 'typeId');
  const month = typeof rawMonth === 'string' ? rawMonth.trim() : '';
  if (!isValidMonthString(month)) {
    throw badRequest('Оберіть місяць у форматі YYYY-MM');
  }
  const monthDate = `${month}-01`;

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [typeRows] = await connection.execute<ChargeTypeRow[]>(
      'SELECT id, name, method, rate FROM charge_types WHERE id = ? LIMIT 1',
      [typeId],
    );
    const chargeType = typeRows[0];
    if (!chargeType) {
      throw notFound('Вид внеску не знайдено');
    }

    const [apartments] = await connection.execute<ApartmentAreaRow[]>(
      'SELECT id, area FROM apartments ORDER BY id ASC',
    );

    const [existingRows] = await connection.execute<RowDataPacket[]>(
      'SELECT apartment_id FROM charges WHERE type_id = ? AND month = ?',
      [typeId, monthDate],
    );
    const existingSet = new Set<number>(
      existingRows.map((r) => Number(r.apartment_id)),
    );

    const rate = Number(chargeType.rate);
    let created = 0;

    for (const apartment of apartments) {
      if (existingSet.has(apartment.id)) {
        continue;
      }

      const amount =
        chargeType.method === 'per_m2'
          ? round2(Number(apartment.area) * rate)
          : round2(rate);

      await connection.execute(
        'INSERT INTO charges (apartment_id, type_id, month, amount) VALUES (?, ?, ?, ?)',
        [apartment.id, typeId, monthDate, amount],
      );
      created += 1;
    }

    await recordAuditLog(
      actor.id,
      'Сформовано нарахування',
      `${month} (${chargeType.name}): ${created}`,
      connection,
    );

    await connection.commit();
    return { created, month, typeId };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

