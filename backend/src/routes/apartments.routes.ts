import { Router } from 'express';
import {
  getApartments,
  getMyApartments,
  patchApartment,
  postApartment,
} from '../controllers/apartments.controller';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

// Owner cabinet
router.get('/my', requireAuth, requireRole('owner'), getMyApartments);

// Staff panel
router.get('/', requireAuth, requireRole('staff'), getApartments);
router.post('/', requireAuth, requireRole('staff'), postApartment);
router.patch('/:id', requireAuth, requireRole('staff'), patchApartment);

export default router;

