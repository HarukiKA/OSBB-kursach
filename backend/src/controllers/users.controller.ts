import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import {
  createUser,
  deleteUser,
  getUserById,
  listUsers,
  updateUser,
} from '../services/users.service';
import { parsePositiveInt } from '../utils/http';

export const getUsersHandler = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const users = await listUsers({
    role: req.query.role,
    apartmentId: req.query.apartmentId,
    active: req.query.active,
    search: req.query.search,
  });
  res.status(200).json({ users });
};

export const getUserByIdHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const id = parsePositiveInt(req.params.id, 'id');
  const user = await getUserById(req.user!, id);
  res.status(200).json({ user });
};

export const createUserHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const user = await createUser(req.body ?? {});
  res.status(201).json({ user });
};

export const updateUserHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const id = parsePositiveInt(req.params.id, 'id');
  const user = await updateUser(req.user!, id, req.body ?? {});
  res.status(200).json({ user });
};

export const deleteUserHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const id = parsePositiveInt(req.params.id, 'id');
  await deleteUser(req.user!, id);
  res.status(200).json({ message: 'Користувача успішно видалено' });
};
