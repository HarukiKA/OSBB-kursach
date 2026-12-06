import { NextFunction, Request, Response } from 'express';
import { Role } from '../generated/prisma/enums';
import { getActiveUserById, PublicUser, verifyAuthToken } from '../services/auth.service';

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
}

export const requireAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ status: 'error', message: 'Спочатку увійдіть у систему' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  const payload = verifyAuthToken(token);
  const user = await getActiveUserById(payload.sub);

  if (!user) {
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
