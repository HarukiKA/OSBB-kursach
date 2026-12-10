import { Router } from 'express';
import {
  getRequest,
  getRequests,
  patchRequest,
  postRequest,
  postRequestComment,
} from '../controllers/requests.controller';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

// Owner (own requests) + Staff (all requests)
router.get('/', requireAuth, requireRole('owner', 'staff'), getRequests);
router.get('/:id', requireAuth, requireRole('owner', 'staff'), getRequest);

// Owner creates requests
router.post('/', requireAuth, requireRole('owner'), postRequest);

// Staff updates status and adds comments
router.patch('/:id', requireAuth, requireRole('staff'), patchRequest);
router.post('/:id/comments', requireAuth, requireRole('staff'), postRequestComment);

export default router;

