import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { getAuditLogs } from '../services/audit.service';
import { listUsers, updateUserByAdmin } from '../services/user.service';

export const getUsers = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  const data = await listUsers();
  res.status(200).json(data);
};

export const patchUser = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const updated = await updateUserByAdmin(req.user!, req.params.id, req.body ?? {});
  res.status(200).json(updated);
};

export const getLogs = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  const data = await getAuditLogs();
  res.status(200).json(data);
};
