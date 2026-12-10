import { Request, Response } from 'express';
import {
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncements,
} from '../services/announcements.service';
import { unauthorized } from '../utils/errors';
import { parsePositiveInt } from '../utils/validation';

export const getAnnouncements = async (_req: Request, res: Response): Promise<void> => {
  const items = await listAnnouncements();
  res.status(200).json(items);
};

export const postAnnouncement = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const { title, text } = req.body ?? {};
  const created = await createAnnouncement(req.user, title, text);
  res.status(201).json(created);
};

export const removeAnnouncement = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const id = parsePositiveInt(req.params.id, 'id');
  await deleteAnnouncement(req.user, id);
  res.status(204).send();
};

