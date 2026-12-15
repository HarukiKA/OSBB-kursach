import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import {
  createRequest,
  getRequestById,
  listRequests,
  updateRequest,
} from '../services/requests.service';
import { parsePositiveInt } from '../utils/http';

export const getRequestsHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const requests = await listRequests(req.user!, {
    status: req.query.status,
    priority: req.query.priority,
    category: req.query.category,
    apartmentId: req.query.apartmentId,
    authorId: req.query.authorId,
    search: req.query.search,
  });
  res.status(200).json({ requests });
};

export const getRequestByIdHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const id = parsePositiveInt(req.params.id, 'id');
  const request = await getRequestById(req.user!, id);
  res.status(200).json({ request });
};

export const createRequestHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const request = await createRequest(req.user!, req.body ?? {});
  res.status(201).json({ request });
};

export const updateRequestHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const id = parsePositiveInt(req.params.id, 'id');
  const request = await updateRequest(req.user!, id, req.body ?? {});
  res.status(200).json({ request });
};

export const updateRequestStatusHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const id = parsePositiveInt(req.params.id, 'id');
  const request = await updateRequest(req.user!, id, {
    status: req.body?.status,
    adminComment: req.body?.adminComment,
  });
  res.status(200).json({ request });
};
