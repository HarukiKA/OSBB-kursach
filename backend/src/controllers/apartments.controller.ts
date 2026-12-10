import { Request, Response } from 'express';
import {
  createApartment,
  listAllApartments,
  listOwnerApartments,
  updateApartment,
} from '../services/apartments.service';
import { unauthorized } from '../utils/errors';
import { parsePositiveInt } from '../utils/validation';

export const getMyApartments = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const apartments = await listOwnerApartments(req.user.id);
  res.status(200).json(apartments);
};

export const getApartments = async (req: Request, res: Response): Promise<void> => {
  const apartments = await listAllApartments(req.query.search);
  res.status(200).json(apartments);
};

export const postApartment = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const { building, number, area, ownerId } = req.body ?? {};
  const created = await createApartment(req.user, { building, number, area, ownerId });
  res.status(201).json(created);
};

export const patchApartment = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const id = parsePositiveInt(req.params.id, 'id');
  const { area, ownerId } = req.body ?? {};
  const updated = await updateApartment(req.user, id, { area, ownerId });
  res.status(200).json(updated);
};

