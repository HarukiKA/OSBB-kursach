import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { AuthUser, UserRole } from '../types';
import { unauthorized } from '../utils/errors';
import { signToken } from '../utils/jwt';
import { verifyPassword } from '../utils/password';
import { requireString } from '../utils/validation';
import { recordAuditLog } from './audit.service';

interface UserAuthRow extends RowDataPacket {
  id: number;
  email: string;
  password_hash: string;
  name: string;
  role: UserRole;
  active: number | boolean;
}

export interface LoginResult {
  token: string;
  user: AuthUser;
}

export const loginUser = async (
  rawEmail: unknown,
  rawPassword: unknown,
): Promise<LoginResult> => {
  const email = requireString(rawEmail, 'Вкажіть email').toLowerCase();
  const password = requireString(rawPassword, 'Вкажіть пароль');

  const [rows] = await pool.execute<UserAuthRow[]>(
    'SELECT id, email, password_hash, name, role, active FROM users WHERE email = ? LIMIT 1',
    [email],
  );

  const row = rows[0];
  if (!row || !Boolean(row.active) || !verifyPassword(password, row.password_hash)) {
    throw unauthorized('Невірний email або пароль');
  }

  const user: AuthUser = {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    active: Boolean(row.active),
  };

  const token = signToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });

  await recordAuditLog(user.id, 'Вхід у систему', '');

  return { token, user };
};

export const logoutUser = async (user: AuthUser): Promise<void> => {
  await recordAuditLog(user.id, 'Вихід із системи', '');
};

