import { Router } from 'express';
import scheduleRoutes from './workspace/scheduleRoutes.js';
import budgetRoutes from './workspace/budgetRoutes.js';
import taskRoutes from './workspace/taskRoutes.js';
import simulationRoutes from './workspace/simulationRoutes.js';
import riskRoutes from './workspace/riskRoutes.js';
import vendorRoutes from './workspace/vendorRoutes.js';
import guestRoutes from './workspace/guestRoutes.js';
import reportRoutes from './workspace/reportRoutes.js';
import layoutRoutes from './workspace/layoutRoutes.js';

const router = Router({ mergeParams: true });

router.use(scheduleRoutes);
router.use(budgetRoutes);
router.use(taskRoutes);
router.use(simulationRoutes);
router.use(riskRoutes);
router.use(vendorRoutes);
router.use(guestRoutes);
router.use(reportRoutes);
router.use(layoutRoutes);

export default router;
