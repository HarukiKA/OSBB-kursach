import { Router } from 'express';
import { getTariffs, patchTariff, postTariff } from '../controllers/tariffs.controller';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

// Public
router.get('/', getTariffs);

// Staff
router.post('/', requireAuth, requireRole('staff'), postTariff);
router.patch('/:id', requireAuth, requireRole('staff'), patchTariff);

export default router;

