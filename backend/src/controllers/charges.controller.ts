import { Request, Response } from 'express';
import {
  generateMonthlyCharges,
  listAllCharges,
  listOwnerCharges,
} from '../services/charges.service';
import { unauthorized } from '../utils/errors';

export const getMyCharges = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const charges = await listOwnerCharges(req.user.id, req.query.month);
  res.status(200).json(charges);
};

export const getCharges = async (req: Request, res: Response): Promise<void> => {
  const charges = await listAllCharges({
    month: req.query.month,
    apartmentId: req.query.apartmentId,
  });
  res.status(200).json(charges);
};

export const postGenerateCharges = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const { typeId, month } = req.body ?? {};
  const result = await generateMonthlyCharges(req.user, typeId, month);
  res.status(201).json(result);
};

