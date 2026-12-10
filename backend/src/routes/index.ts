import { Router } from 'express';
import adminRoutes from './admin.routes';
import authRoutes from './auth.routes';
import communityRoutes from './community.routes';
import financeRoutes from './finance.routes';
import healthRoutes from './health.routes';
import requestRoutes from './request.routes';

const router = Router();

router.use(healthRoutes);
router.use(authRoutes);
router.use(financeRoutes);
router.use(requestRoutes);
router.use(communityRoutes);
router.use(adminRoutes);

export default router;
