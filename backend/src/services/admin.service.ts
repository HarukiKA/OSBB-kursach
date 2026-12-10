import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { AuthUser, USER_ROLES, UserRole } from '../types';
import { badRequest, conflict, notFound } from '../utils/errors';
import { hashPassword } from '../utils/password';
import { optionalString, parsePositiveInt, requireString } from '../utils/validation';
import { AuditLogEntry, getAuditLogs, recordAuditLog } from './audit.service';

export interface AdminUserItem {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
}

interface UserRow extends RowDataPacket {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  active: number | boolean;
  created_at: Date | string;
}

const isUserRole = (value: unknown): value is UserRole =>
  typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);

const mapUserRow = (row: UserRow): AdminUserItem => ({
  id: row.id,
  email: row.email,
  name: row.name,
  role: row.role,
  active: Boolean(row.active),
  createdAt:
    row.created_at instanceof Date
      ? row.created_at.toISOString()
      : new Date(row.created_at).toISOString(),
});

export const listUsers = async (): Promise<AdminUserItem[]> => {
  const [rows] = await pool.execute<UserRow[]>(
    'SELECT id, email, name, role, active, created_at FROM users ORDER BY id ASC',
  );
  return rows.map(mapUserRow);
};

export const createUser = async (
  admin: AuthUser,
  payload: {
    email?: unknown;
    password?: unknown;
    name?: unknown;
    role?: unknown;
    active?: unknown;
  },
): Promise<AdminUserItem> => {
  const email = requireString(payload.email, 'Вкажіть коректний email', 3).toLowerCase();
  if (!email.includes('@')) {
    throw badRequest('Вкажіть коректний email');
  }
  const password = requireString(
    payload.password,
    'Пароль має містити щонайменше 6 символів',
    6,
  );
  const name = requireString(payload.name, 'Вкажіть ПІБ користувача', 2);
  const role = payload.role ?? 'owner';
  if (!isUserRole(role)) {
    throw badRequest('Невірна роль (допустимі: owner, staff, admin)');
  }
  const active = payload.active === undefined ? true : Boolean(payload.active);

  const [existing] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM users WHERE email = ? LIMIT 1',
    [email],
  );
  if (existing.length > 0) {
    throw conflict('Користувач із таким email вже існує');
  }

  const passwordHash = hashPassword(password);
  const [result] = await pool.execute<ResultSetHeader>(
    'INSERT INTO users (email, password_hash, name, role, active) VALUES (?, ?, ?, ?, ?)',
    [email, passwordHash, name, role, active ? 1 : 0],
  );

  await recordAuditLog(admin.id, 'Створено користувача', `${email}: ${role}`);

  const [rows] = await pool.execute<UserRow[]>(
    'SELECT id, email, name, role, active, created_at FROM users WHERE id = ? LIMIT 1',
    [result.insertId],
  );
  return mapUserRow(rows[0]);
};

export const updateUser = async (
  admin: AuthUser,
  userId: number,
  payload: { role?: unknown; active?: unknown; name?: unknown },
): Promise<AdminUserItem> => {
  const [rows] = await pool.execute<UserRow[]>(
    'SELECT id, email, name, role, active, created_at FROM users WHERE id = ? LIMIT 1',
    [userId],
  );
  const existing = rows[0];
  if (!existing) {
    throw notFound('Користувача не знайдено');
  }

  const nextRole = payload.role !== undefined ? payload.role : existing.role;
  if (!isUserRole(nextRole)) {
    throw badRequest('Невірна роль (допустимі: owner, staff, admin)');
  }

  const nextActive =
    payload.active !== undefined ? Boolean(payload.active) : Boolean(existing.active);

  const nextName =
    payload.name !== undefined
      ? requireString(payload.name, 'Вкажіть ПІБ користувача', 2)
      : existing.name;

  if (existing.id === admin.id && (nextRole !== existing.role || !nextActive)) {
    throw badRequest('Не можна змінити власну роль або заблокувати себе');
  }

  await pool.execute(
    'UPDATE users SET name = ?, role = ?, active = ? WHERE id = ?',
    [nextName, nextRole, nextActive ? 1 : 0, userId],
  );

  await recordAuditLog(
    admin.id,
    'Змінено користувача',
    `${existing.email}: ${nextRole}${nextActive ? '' : ', заблоковано'}`,
  );

  return {
    id: existing.id,
    email: existing.email,
    name: nextName,
    role: nextRole,
    active: nextActive,
    createdAt:
      existing.created_at instanceof Date
        ? existing.created_at.toISOString()
        : new Date(existing.created_at).toISOString(),
  };
};

export const listAdminAuditLogs = async (query: {
  limit?: unknown;
  userId?: unknown;
  action?: unknown;
}): Promise<AuditLogEntry[]> => {
  const limit =
    query.limit !== undefined && query.limit !== ''
      ? parsePositiveInt(query.limit, 'limit')
      : 100;
  const userId =
    query.userId !== undefined && query.userId !== ''
      ? parsePositiveInt(query.userId, 'userId')
      : undefined;
  const action = optionalString(query.action) || undefined;

  return getAuditLogs({ limit, userId, action });
};

