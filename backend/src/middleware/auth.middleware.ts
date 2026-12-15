import { NextFunction, Request, Response } from 'express';
import { Role } from '../generated/prisma/enums';
import { getActiveUserById, PublicUser, verifyAuthToken } from '../services/auth.service';
import { AUTH_COOKIE_NAME, clearAuthCookie, parseCookies } from '../utils/cookie';

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
}

export const extractRequestToken = (req: Request): string | null => {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const bearer = header.slice('Bearer '.length).trim();
    if (bearer) return bearer;
  }

  const cookies = parseCookies(req.headers.cookie);
  return cookies[AUTH_COOKIE_NAME] || null;
};

export const requireAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const token = extractRequestToken(req);
  if (!token) {
    res.status(401).json({ status: 'error', message: 'Спочатку увійдіть у систему' });
    return;
  }

  let user: PublicUser | null = null;
  try {
    const payload = verifyAuthToken(token);
    user = await getActiveUserById(payload.sub);
  } catch {
    clearAuthCookie(res);
    res.status(401).json({
      status: 'error',
      message: 'Недійсний або прострочений токен авторизації',
    });
    return;
  }

  if (!user) {
    clearAuthCookie(res);
    res.status(401).json({ status: 'error', message: 'Користувача не знайдено або заблоковано' });
    return;
  }

  req.user = user;
  next();
};

export const requireRole = (roles: Role[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ status: 'error', message: 'Спочатку увійдіть у систему' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ status: 'error', message: 'Доступ заборонено' });
      return;
    }
    next();
  };
};
