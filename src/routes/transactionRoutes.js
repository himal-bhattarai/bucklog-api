import { Router } from 'express';
import { body, query } from 'express-validator';
import * as txController from '../controllers/transactionController.js';
import { protectRoute } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(protectRoute);

const txRules = [
  body('type').isIn(['income', 'expense', 'transfer']).withMessage('Invalid transaction type'),
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be a positive number'),
  body('category').notEmpty().withMessage('Category is required'),
  body('date').optional().isISO8601().withMessage('Invalid date format'),
];

router.get('/', txController.getTransactions);
router.get('/categories', txController.getCategories);
router.get('/tags', txController.getAllTags);
router.get('/:id', txController.getTransaction);
router.post('/', txRules, validate, txController.createTransaction);
router.patch('/:id', txController.updateTransaction);
router.delete('/bulk', txController.bulkDeleteTransactions);
router.delete('/:id', txController.deleteTransaction);

export default router;
