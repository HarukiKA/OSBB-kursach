import { Router } from 'express';
import apartmentsRoutes from './apartments.routes';
import authRoutes from './auth.routes';
import dashboardRoutes from './dashboard.routes';
import healthRoutes from './health.routes';
import paymentsRoutes from './payments.routes';
import requestsRoutes from './requests.routes';
import usersRoutes from './users.routes';

const router = Router();

router.use(healthRoutes);
router.use(authRoutes);
router.use(usersRoutes);
router.use(apartmentsRoutes);
router.use(paymentsRoutes);
router.use(requestsRoutes);
router.use(dashboardRoutes);

export default router;
