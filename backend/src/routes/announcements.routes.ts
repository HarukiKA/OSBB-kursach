import { Router } from 'express';
import {
  getAnnouncements,
  postAnnouncement,
  removeAnnouncement,
} from '../controllers/announcements.controller';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

// Public
router.get('/', getAnnouncements);

// Staff
router.post('/', requireAuth, requireRole('staff'), postAnnouncement);
router.delete('/:id', requireAuth, requireRole('staff'), removeAnnouncement);

export default router;

