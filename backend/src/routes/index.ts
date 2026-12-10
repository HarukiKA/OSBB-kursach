import { Router } from 'express';
import adminRoutes from './admin.routes';
import announcementsRoutes from './announcements.routes';
import apartmentsRoutes from './apartments.routes';
import authRoutes from './auth.routes';
import chargesRoutes from './charges.routes';
import debtorsRoutes from './debtors.routes';
import healthRoutes from './health.routes';
import paymentsRoutes from './payments.routes';
import pollsRoutes from './polls.routes';
import requestsRoutes from './requests.routes';
import tariffsRoutes from './tariffs.routes';

const router = Router();

router.use(healthRoutes);
router.use('/auth', authRoutes);
router.use('/announcements', announcementsRoutes);
router.use('/tariffs', tariffsRoutes);
router.use('/charge-types', tariffsRoutes);
router.use('/apartments', apartmentsRoutes);
router.use('/charges', chargesRoutes);
router.use('/payments', paymentsRoutes);
router.use('/debtors', debtorsRoutes);
router.use('/requests', requestsRoutes);
router.use('/polls', pollsRoutes);
router.use('/admin', adminRoutes);

export default router;
