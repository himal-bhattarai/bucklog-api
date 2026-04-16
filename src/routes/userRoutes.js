import { Router } from 'express';
import { body } from 'express-validator';
import * as userController from '../controllers/userController.js';
import { protectRoute } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(protectRoute);

const profileRules = [
  body('name').optional().trim().isLength({ min: 2, max: 60 }),
  body('currency').optional().isLength({ max: 3 }),
  body('monthlyIncome').optional().isNumeric().isFloat({ min: 0 }),
];

router.get('/profile', userController.getProfile);
router.patch('/profile', profileRules, validate, userController.updateProfile);
router.delete('/account', userController.deleteAccount);
router.get('/sessions', userController.getSessions);
router.delete('/sessions', userController.revokeAllSessions);
router.delete('/sessions/:sessionId', userController.revokeSession);

export default router;
