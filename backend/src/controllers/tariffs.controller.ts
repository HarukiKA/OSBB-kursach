import { Request, Response } from 'express';
import { createTariff, listTariffs, updateTariff } from '../services/tariffs.service';
import { unauthorized } from '../utils/errors';
import { parsePositiveInt } from '../utils/validation';

export const getTariffs = async (_req: Request, res: Response): Promise<void> => {
  const tariffs = await listTariffs();
  res.status(200).json(tariffs);
};

export const postTariff = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const { name, method, rate } = req.body ?? {};
  const created = await createTariff(req.user, name, method, rate);
  res.status(201).json(created);
};

export const patchTariff = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const id = parsePositiveInt(req.params.id, 'id');
  const { name, method, rate } = req.body ?? {};
  const updated = await updateTariff(req.user, id, { name, method, rate });
  res.status(200).json(updated);
};

