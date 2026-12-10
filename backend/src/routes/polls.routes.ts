import { Router } from 'express';
import { getPolls, postPoll, postPollVote } from '../controllers/polls.controller';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

// Owner + Staff can view polls & results
router.get('/', requireAuth, requireRole('owner', 'staff'), getPolls);

// Staff creates polls
router.post('/', requireAuth, requireRole('staff'), postPoll);

// Owner votes in polls
router.post('/:id/vote', requireAuth, requireRole('owner'), postPollVote);

export default router;

