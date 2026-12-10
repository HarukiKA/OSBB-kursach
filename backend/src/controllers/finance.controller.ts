import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import {
  createApartment,
  createPayment,
  generateMonthlyCharges,
  listAllApartments,
  listChargeTypes,
  listDebtors,
  listMyApartments,
  listMyCharges,
  listMyPayments,
  listRecentPayments,
} from '../services/finance.service';

export const getChargeTypes = async (_req: Request, res: Response): Promise<void> => {
  const data = await listChargeTypes();
  res.status(200).json(data);
};

export const getMyApartments = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const data = await listMyApartments(req.user!.id);
  res.status(200).json(data);
};

export const getApartments = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  const data = await listAllApartments();
  res.status(200).json(data);
};

export const postApartment = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const created = await createApartment(req.user!, req.body ?? {});
  res.status(201).json(created);
};

export const getDebtors = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  const data = await listDebtors();
  res.status(200).json(data);
};

export const getMyCharges = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const data = await listMyCharges(req.user!.id);
  res.status(200).json(data);
};

export const postGenerateCharges = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const result = await generateMonthlyCharges(req.user!, req.body ?? {});
  res.status(201).json(result);
};

export const getMyPayments = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const data = await listMyPayments(req.user!.id);
  res.status(200).json(data);
};

export const getPayments = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  const data = await listRecentPayments();
  res.status(200).json(data);
};

export const postPayment = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const created = await createPayment(req.user!, req.body ?? {});
  res.status(201).json(created);
};
