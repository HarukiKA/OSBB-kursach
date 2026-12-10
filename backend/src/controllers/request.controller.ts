import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { createRequest, listRequests, updateRequest } from '../services/request.service';

export const getRequests = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const data = await listRequests(req.user!);
  res.status(200).json(data);
};

export const postRequest = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const created = await createRequest(req.user!, req.body ?? {});
  res.status(201).json(created);
};

export const patchRequest = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const updated = await updateRequest(req.user!, req.params.id, req.body ?? {});
  res.status(200).json(updated);
};
