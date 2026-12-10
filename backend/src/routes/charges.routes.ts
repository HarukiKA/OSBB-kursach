import { Router } from 'express';
import {
  getCharges,
  getMyCharges,
  postGenerateCharges,
} from '../controllers/charges.controller';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

// Owner cabinet
router.get('/my', requireAuth, requireRole('owner'), getMyCharges);

// Staff panel
router.get('/', requireAuth, requireRole('staff'), getCharges);
router.post('/generate', requireAuth, requireRole('staff'), postGenerateCharges);

export default router;

