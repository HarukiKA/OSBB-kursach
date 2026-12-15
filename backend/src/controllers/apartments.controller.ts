import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import {
  createApartment,
  getApartmentById,
  listApartments,
  updateApartment,
} from '../services/apartments.service';
import { parsePositiveInt } from '../utils/http';

export const getApartmentsHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const apartments = await listApartments(req.user!, {
    entrance: req.query.entrance,
    vacant: req.query.vacant,
    search: req.query.search,
  });
  res.status(200).json({ apartments });
};

export const getApartmentByIdHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const id = parsePositiveInt(req.params.id, 'id');
  const apartment = await getApartmentById(req.user!, id);
  res.status(200).json({ apartment });
};

export const createApartmentHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const apartment = await createApartment(req.body ?? {});
  res.status(201).json({ apartment });
};

export const updateApartmentHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const id = parsePositiveInt(req.params.id, 'id');
  const apartment = await updateApartment(id, req.body ?? {});
  res.status(200).json({ apartment });
};

export const bindApartmentResidentsHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const id = parsePositiveInt(req.params.id, 'id');
  const apartment = await updateApartment(id, {
    residentIds: req.body?.residentIds,
  });
  res.status(200).json({ apartment });
};
