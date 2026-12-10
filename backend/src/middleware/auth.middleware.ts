import { NextFunction, Request, Response } from 'express';
import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { AuthUser, UserRole } from '../types';
import { forbidden, unauthorized } from '../utils/errors';
import { verifyToken } from '../utils/jwt';

interface UserRow extends RowDataPacket {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  active: number | boolean;
}

export const requireAuth = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw unauthorized();
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw unauthorized();
    }

    const payload = verifyToken(token);
    if (!payload) {
      throw unauthorized('Недійсний або прострочений токен авторизації');
    }

    const [rows] = await pool.execute<UserRow[]>(
      'SELECT id, email, name, role, active FROM users WHERE id = ? LIMIT 1',
      [payload.sub],
    );

    const row = rows[0];
    if (!row || !Boolean(row.active)) {
      throw unauthorized('Обліковий запис не знайдено або заблоковано');
    }

    const user: AuthUser = {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      active: Boolean(row.active),
    };

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

export const requireRole = (...roles: UserRole[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(unauthorized());
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(forbidden());
      return;
    }

    next();
  };
};

