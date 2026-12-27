import { Response } from 'express';
import { Role } from '../generated/prisma/enums';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import {
  createPayment,
  createTariff,
  getPaymentById,
  listPayments,
  listTariffs,
  updatePayment,
  updateTariff,
} from '../services/payments.service';
import { parsePositiveInt } from '../utils/http';

export const getPaymentsHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const result = await listPayments(req.user!, {
    apartmentId: req.query.apartmentId,
    userId: req.query.userId,
    tariffId: req.query.tariffId,
    status: req.query.status,
    period: req.query.period,
    fromPeriod: req.query.fromPeriod,
    toPeriod: req.query.toPeriod,
  });
  res.status(200).json(result);
};

export const getPaymentByIdHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const id = parsePositiveInt(req.params.id, 'id');
  const payment = await getPaymentById(req.user!, id);
  res.status(200).json({ payment });
};

export const createPaymentHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const payment = await createPayment(req.user!, req.body ?? {});
  res.status(201).json({ payment });
};

export const updatePaymentHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const id = parsePositiveInt(req.params.id, 'id');
  const payment = await updatePayment(req.user!, id, req.body ?? {});
  res.status(200).json({ payment });
};

export const getTariffsHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const onlyActive =
    !req.user || req.user.role === Role.RESIDENT || req.query.active === 'true';
  const tariffs = await listTariffs(onlyActive);
  res.status(200).json({ tariffs });
};

export const createTariffHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const tariff = await createTariff(req.body ?? {});
  res.status(201).json({ tariff });
};

export const updateTariffHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const id = parsePositiveInt(req.params.id, 'id');
  const tariff = await updateTariff(id, req.body ?? {});
  res.status(200).json({ tariff });
};
