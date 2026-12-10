import { Request, Response } from 'express';
import {
  addRequestComment,
  createRequest,
  getRequestById,
  listRequests,
  updateRequestStatusAndComment,
} from '../services/requests.service';
import { unauthorized } from '../utils/errors';
import { parsePositiveInt } from '../utils/validation';

export const getRequests = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const items = await listRequests(req.user, req.query.status);
  res.status(200).json(items);
};

export const getRequest = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const id = parsePositiveInt(req.params.id, 'id');
  const item = await getRequestById(req.user, id);
  res.status(200).json(item);
};

export const postRequest = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const { apartmentId, title, description } = req.body ?? {};
  const created = await createRequest(req.user, { apartmentId, title, description });
  res.status(201).json(created);
};

export const patchRequest = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const id = parsePositiveInt(req.params.id, 'id');
  const { status, comment } = req.body ?? {};
  const updated = await updateRequestStatusAndComment(req.user, id, { status, comment });
  res.status(200).json(updated);
};

export const postRequestComment = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const id = parsePositiveInt(req.params.id, 'id');
  const { text } = req.body ?? {};
  const comment = await addRequestComment(req.user, id, text);
  res.status(201).json(comment);
};

