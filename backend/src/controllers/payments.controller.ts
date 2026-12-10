import { Request, Response } from 'express';
import {
  createPayment,
  listOwnerPayments,
  listRecentPayments,
} from '../services/payments.service';
import { unauthorized } from '../utils/errors';

export const getMyPayments = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const payments = await listOwnerPayments(req.user.id);
  res.status(200).json(payments);
};

export const getPayments = async (req: Request, res: Response): Promise<void> => {
  const payments = await listRecentPayments({
    limit: req.query.limit,
    apartmentId: req.query.apartmentId,
  });
  res.status(200).json(payments);
};

export const postPayment = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const { apartmentId, date, amount, note } = req.body ?? {};
  const created = await createPayment(req.user, { apartmentId, date, amount, note });
  res.status(201).json(created);
};

