import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { getDashboardForUser } from '../services/dashboard.service';

export const getDashboardHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const result = await getDashboardForUser(req.user!);
  res.status(200).json(result);
};
