import { Request, Response } from 'express';
import { loginUser, logoutUser } from '../services/auth.service';
import { unauthorized } from '../utils/errors';

export const login = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body ?? {};
  const result = await loginUser(email, password);
  res.status(200).json(result);
};

export const getCurrentUser = (req: Request, res: Response): void => {
  if (!req.user) {
    throw unauthorized();
  }
  res.status(200).json({ user: req.user });
};

export const logout = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  await logoutUser(req.user);
  res.status(200).json({ status: 'ok' });
};

