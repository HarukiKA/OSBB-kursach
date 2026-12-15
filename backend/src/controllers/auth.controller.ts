import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { loginUser, registerUser } from '../services/auth.service';
import { clearAuthCookie, setAuthCookie } from '../utils/cookie';

export const register = async (req: Request, res: Response): Promise<void> => {
  const result = await registerUser(req.body ?? {});
  setAuthCookie(res, result.token);
  res.status(201).json(result);
};

export const login = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body ?? {};
  const result = await loginUser(email, password);
  setAuthCookie(res, result.token);
  res.status(200).json(result);
};

export const me = (req: AuthenticatedRequest, res: Response): void => {
  res.status(200).json({ user: req.user });
};

export const logout = (_req: Request, res: Response): void => {
  clearAuthCookie(res);
  res.status(200).json({ message: 'Вихід виконано успішно' });
};
