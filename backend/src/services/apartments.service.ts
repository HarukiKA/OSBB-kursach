import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { AuthUser } from '../types';
import { badRequest, conflict, notFound } from '../utils/errors';
import {
  formatApartmentLabel,
  optionalString,
  parsePositiveInt,
  parsePositiveNumber,
  requireString,
  round2,
} from '../utils/validation';
import { recordAuditLog } from './audit.service';

export interface ApartmentSummary {
  id: number;
  building: string;
  number: string;
  label: string;
  area: number;
  ownerId: number | null;
  owner: string;
  balance: number;
}

interface ApartmentWithBalanceRow extends RowDataPacket {
  id: number;
  building: string;
  number: string;
  area: string | number;
  owner_id: number | null;
  owner_name: string | null;
  balance: string | number;
}

const APARTMENT_BALANCE_SELECT = `
  SELECT
    a.id,
    a.building,
    a.number,
    a.area,
    a.owner_id,
    u.name AS owner_name,
    COALESCE(p.total_paid, 0) - COALESCE(c.total_charged, 0) AS balance
  FROM apartments a
  LEFT JOIN users u ON u.id = a.owner_id
  LEFT JOIN (
    SELECT apartment_id, SUM(amount) AS total_paid
    FROM payments
    GROUP BY apartment_id
  ) p ON p.apartment_id = a.id
  LEFT JOIN (
    SELECT apartment_id, SUM(amount) AS total_charged
    FROM charges
    GROUP BY apartment_id
  ) c ON c.apartment_id = a.id
`;

const mapApartmentRow = (row: ApartmentWithBalanceRow): ApartmentSummary => ({
  id: row.id,
  building: row.building,
  number: row.number,
  label: formatApartmentLabel(row.building, row.number),
  area: round2(Number(row.area)),
  ownerId: row.owner_id,
  owner: row.owner_name ?? '—',
  balance: round2(Number(row.balance)),
});

export const listOwnerApartments = async (ownerId: number): Promise<ApartmentSummary[]> => {
  const [rows] = await pool.execute<ApartmentWithBalanceRow[]>(
    `${APARTMENT_BALANCE_SELECT} WHERE a.owner_id = ? ORDER BY a.building ASC, a.number ASC`,
    [ownerId],
  );
  return rows.map(mapApartmentRow);
};

export const listAllApartments = async (searchRaw?: unknown): Promise<ApartmentSummary[]> => {
  const search = optionalString(searchRaw).toLowerCase();
  const [rows] = await pool.execute<ApartmentWithBalanceRow[]>(
    `${APARTMENT_BALANCE_SELECT} ORDER BY a.building ASC, a.number ASC`,
  );

  const apartments = rows.map(mapApartmentRow);
  if (!search) {
    return apartments;
  }

  return apartments.filter((apt) =>
    `${apt.label} ${apt.owner}`.toLowerCase().includes(search),
  );
};

export const createApartment = async (
  actor: AuthUser,
  payload: { building?: unknown; number?: unknown; area?: unknown; ownerId?: unknown },
): Promise<ApartmentSummary> => {
  const building = requireString(payload.building, 'Заповніть будинок і номер квартири');
  const number = requireString(payload.number, 'Заповніть будинок і номер квартири');
  const area = round2(parsePositiveNumber(payload.area, 'Площа має бути більшою за 0'));

  let ownerId: number | null = null;
  let ownerName = '—';
  if (payload.ownerId !== undefined && payload.ownerId !== null && payload.ownerId !== '') {
    ownerId = parsePositiveInt(payload.ownerId, 'ownerId');
    const [ownerRows] = await pool.execute<RowDataPacket[]>(
      'SELECT id, name FROM users WHERE id = ? LIMIT 1',
      [ownerId],
    );
    const ownerRow = ownerRows[0] as { id: number; name: string } | undefined;
    if (!ownerRow) {
      throw badRequest('Вказаного співвласника не знайдено');
    }
    ownerName = ownerRow.name;
  }

  const [existing] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM apartments WHERE building = ? AND number = ? LIMIT 1',
    [building, number],
  );
  if (existing.length > 0) {
    throw conflict('Така квартира вже існує');
  }

  const [result] = await pool.execute<ResultSetHeader>(
    'INSERT INTO apartments (building, number, area, owner_id) VALUES (?, ?, ?, ?)',
    [building, number, area, ownerId],
  );

  const label = formatApartmentLabel(building, number);
  await recordAuditLog(actor.id, 'Додано квартиру', label);

  return {
    id: result.insertId,
    building,
    number,
    label,
    area,
    ownerId,
    owner: ownerName,
    balance: 0,
  };
};

export const updateApartment = async (
  actor: AuthUser,
  apartmentId: number,
  payload: { area?: unknown; ownerId?: unknown },
): Promise<ApartmentSummary> => {
  const [rows] = await pool.execute<ApartmentWithBalanceRow[]>(
    `${APARTMENT_BALANCE_SELECT} WHERE a.id = ? LIMIT 1`,
    [apartmentId],
  );
  const existing = rows[0];
  if (!existing) {
    throw notFound('Квартиру не знайдено');
  }

  const area =
    payload.area !== undefined
      ? round2(parsePositiveNumber(payload.area, 'Площа має бути більшою за 0'))
      : round2(Number(existing.area));

  let ownerId = existing.owner_id;
  if (payload.ownerId !== undefined) {
    if (payload.ownerId === null || payload.ownerId === '' || payload.ownerId === 0) {
      ownerId = null;
    } else {
      ownerId = parsePositiveInt(payload.ownerId, 'ownerId');
      const [ownerRows] = await pool.execute<RowDataPacket[]>(
        'SELECT id FROM users WHERE id = ? LIMIT 1',
        [ownerId],
      );
      if (ownerRows.length === 0) {
        throw badRequest('Вказаного співвласника не знайдено');
      }
    }
  }

  await pool.execute(
    'UPDATE apartments SET area = ?, owner_id = ? WHERE id = ?',
    [area, ownerId, apartmentId],
  );

  const label = formatApartmentLabel(existing.building, existing.number);
  await recordAuditLog(actor.id, 'Оновлено квартиру', label);

  const [updatedRows] = await pool.execute<ApartmentWithBalanceRow[]>(
    `${APARTMENT_BALANCE_SELECT} WHERE a.id = ? LIMIT 1`,
    [apartmentId],
  );
  return mapApartmentRow(updatedRows[0]);
};

