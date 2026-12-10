import { Request, Response } from 'express';
import {
  createUser,
  listAdminAuditLogs,
  listUsers,
  updateUser,
} from '../services/admin.service';
import { unauthorized } from '../utils/errors';
import { parsePositiveInt } from '../utils/validation';

export const getUsers = async (_req: Request, res: Response): Promise<void> => {
  const users = await listUsers();
  res.status(200).json(users);
};

export const postUser = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const { email, password, name, role, active } = req.body ?? {};
  const created = await createUser(req.user, { email, password, name, role, active });
  res.status(201).json(created);
};

export const patchUser = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const userId = parsePositiveInt(req.params.id, 'id');
  const { role, active, name } = req.body ?? {};
  const updated = await updateUser(req.user, userId, { role, active, name });
  res.status(200).json(updated);
};

export const getAuditLog = async (req: Request, res: Response): Promise<void> => {
  const logs = await listAdminAuditLogs({
    limit: req.query.limit,
    userId: req.query.userId,
    action: req.query.action,
  });
  res.status(200).json(logs);
};

