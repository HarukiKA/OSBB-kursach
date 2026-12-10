import { Router } from 'express';
import { Role } from '../generated/prisma/enums';
import { requireAuth, requireRole } from '../middleware/auth.middleware';
import {
  getAnnouncements,
  getPolls,
  postAnnouncement,
  postPoll,
  postPollVote,
} from '../controllers/community.controller';

const router = Router();

// Public
router.get('/announcements', getAnnouncements);

// Staff
router.post('/announcements', requireAuth, requireRole([Role.staff]), postAnnouncement);

// Owner & Staff
router.get('/polls', requireAuth, requireRole([Role.owner, Role.staff]), getPolls);
router.post('/polls', requireAuth, requireRole([Role.staff]), postPoll);
router.post('/polls/:id/vote', requireAuth, requireRole([Role.owner]), postPollVote);

export default router;
