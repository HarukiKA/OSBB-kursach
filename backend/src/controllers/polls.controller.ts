import { Request, Response } from 'express';
import { createPoll, listPolls, voteInPoll } from '../services/polls.service';
import { unauthorized } from '../utils/errors';
import { parsePositiveInt } from '../utils/validation';

export const getPolls = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const polls = await listPolls(req.user);
  res.status(200).json(polls);
};

export const postPoll = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const { question, options, closesAt } = req.body ?? {};
  const created = await createPoll(req.user, { question, options, closesAt });
  res.status(201).json(created);
};

export const postPollVote = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw unauthorized();
  }
  const pollId = parsePositiveInt(req.params.id, 'id');
  const { optionId } = req.body ?? {};
  const result = await voteInPoll(req.user, pollId, optionId);
  res.status(201).json(result);
};

