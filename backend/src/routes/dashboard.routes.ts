import { Router } from 'express';
import { getDashboardHandler } from '../controllers/dashboard.controller';
import { requireAuth } from '../middleware/auth.middleware';

const router = Router();

router.get('/dashboard', requireAuth, getDashboardHandler);

export default router;
