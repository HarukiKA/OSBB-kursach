import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import {
  createAnnouncement,
  createPoll,
  listAnnouncements,
  listPolls,
  voteInPoll,
} from '../services/community.service';

export const getAnnouncements = async (_req: Request, res: Response): Promise<void> => {
  const data = await listAnnouncements();
  res.status(200).json(data);
};

export const postAnnouncement = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const created = await createAnnouncement(req.user!, req.body ?? {});
  res.status(201).json(created);
};

export const getPolls = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const data = await listPolls(req.user!);
  res.status(200).json(data);
};

export const postPoll = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const created = await createPoll(req.user!, req.body ?? {});
  res.status(201).json(created);
};

export const postPollVote = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const result = await voteInPoll(req.user!, req.params.id, req.body?.optionId);
  res.status(201).json(result);
};
