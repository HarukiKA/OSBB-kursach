import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { AuthUser, CHARGE_METHODS, ChargeMethod } from '../types';
import { badRequest, conflict, notFound } from '../utils/errors';
import { parsePositiveNumber, requireString, round2 } from '../utils/validation';
import { recordAuditLog } from './audit.service';

export interface TariffItem {
  id: number;
  name: string;
  method: ChargeMethod;
  rate: number;
}

interface ChargeTypeRow extends RowDataPacket {
  id: number;
  name: string;
  method: ChargeMethod;
  rate: string | number;
}

const isChargeMethod = (value: unknown): value is ChargeMethod =>
  typeof value === 'string' && (CHARGE_METHODS as readonly string[]).includes(value);

export const listTariffs = async (): Promise<TariffItem[]> => {
  const [rows] = await pool.execute<ChargeTypeRow[]>(
    'SELECT id, name, method, rate FROM charge_types ORDER BY id ASC',
  );

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    method: row.method,
    rate: round2(Number(row.rate)),
  }));
};

export const createTariff = async (
  actor: AuthUser,
  rawName: unknown,
  rawMethod: unknown,
  rawRate: unknown,
): Promise<TariffItem> => {
  const name = requireString(rawName, 'Вкажіть назву тарифу (щонайменше 2 символи)', 2);
  if (!isChargeMethod(rawMethod)) {
    throw badRequest('Невірний спосіб розрахунку (допустимі: per_m2, fixed)');
  }
  const rate = round2(parsePositiveNumber(rawRate, 'Ставка тарифу має бути більшою за 0'));

  const [existing] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM charge_types WHERE name = ? LIMIT 1',
    [name],
  );
  if (existing.length > 0) {
    throw conflict('Тариф з такою назвою вже існує');
  }

  const [result] = await pool.execute<ResultSetHeader>(
    'INSERT INTO charge_types (name, method, rate) VALUES (?, ?, ?)',
    [name, rawMethod, rate],
  );

  await recordAuditLog(actor.id, 'Створено тариф', `${name} (${rawMethod}): ${rate.toFixed(2)}`);

  return {
    id: result.insertId,
    name,
    method: rawMethod,
    rate,
  };
};

export const updateTariff = async (
  actor: AuthUser,
  tariffId: number,
  payload: { name?: unknown; method?: unknown; rate?: unknown },
): Promise<TariffItem> => {
  const [rows] = await pool.execute<ChargeTypeRow[]>(
    'SELECT id, name, method, rate FROM charge_types WHERE id = ? LIMIT 1',
    [tariffId],
  );
  const existing = rows[0];
  if (!existing) {
    throw notFound('Тариф не знайдено');
  }

  const name =
    payload.name !== undefined
      ? requireString(payload.name, 'Вкажіть назву тарифу (щонайменше 2 символи)', 2)
      : existing.name;

  const method = payload.method !== undefined ? payload.method : existing.method;
  if (!isChargeMethod(method)) {
    throw badRequest('Невірний спосіб розрахунку (допустимі: per_m2, fixed)');
  }

  const rate =
    payload.rate !== undefined
      ? round2(parsePositiveNumber(payload.rate, 'Ставка тарифу має бути більшою за 0'))
      : round2(Number(existing.rate));

  await pool.execute(
    'UPDATE charge_types SET name = ?, method = ?, rate = ? WHERE id = ?',
    [name, method, rate, tariffId],
  );

  await recordAuditLog(actor.id, 'Оновлено тариф', `${name} (${method}): ${rate.toFixed(2)}`);

  return { id: tariffId, name, method, rate };
};

