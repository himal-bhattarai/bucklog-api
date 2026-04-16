// budgetRoutes.js
import { Router as BudgetRouter } from 'express';
import * as budgetController from '../controllers/budgetController.js';
import { protectRoute } from '../middleware/auth.js';

const budgetRouter = BudgetRouter();
budgetRouter.use(protectRoute);
budgetRouter.get('/', budgetController.getBudgets);
budgetRouter.get('/vs-actual', budgetController.getBudgetsVsActual);
budgetRouter.get('/:id', budgetController.getBudget);
budgetRouter.post('/', budgetController.createBudget);
budgetRouter.patch('/:id', budgetController.updateBudget);
budgetRouter.delete('/:id', budgetController.deleteBudget);

export { budgetRouter };

// ─────────────────────────────────────────────────────────────

import { Router as AccountRouter } from 'express';
import * as accountController from '../controllers/accountController.js';

const accountRouter = AccountRouter();
accountRouter.use(protectRoute);
accountRouter.get('/', accountController.getAccounts);
accountRouter.get('/:id', accountController.getAccount);
accountRouter.get('/:id/transactions', accountController.getAccountTransactions);
accountRouter.post('/', accountController.createAccount);
accountRouter.patch('/:id', accountController.updateAccount);
accountRouter.patch('/:id/deactivate', accountController.deactivateAccount);
accountRouter.delete('/:id', accountController.deleteAccount);

export { accountRouter };

// ─────────────────────────────────────────────────────────────

import { Router as GoalRouter } from 'express';
import * as goalController from '../controllers/goalController.js';

const goalRouter = GoalRouter();
goalRouter.use(protectRoute);
goalRouter.get('/', goalController.getGoals);
goalRouter.get('/:id', goalController.getGoal);
goalRouter.post('/', goalController.createGoal);
goalRouter.patch('/:id', goalController.updateGoal);
goalRouter.post('/:id/contribute', goalController.contributeToGoal);
goalRouter.delete('/:id', goalController.deleteGoal);

export { goalRouter };

// ─────────────────────────────────────────────────────────────

import { Router as RecurringRouter } from 'express';
import * as recurringController from '../controllers/recurringController.js';

const recurringRouter = RecurringRouter();
recurringRouter.use(protectRoute);
recurringRouter.get('/', recurringController.getRecurring);
recurringRouter.get('/upcoming', recurringController.getUpcoming);
recurringRouter.get('/:id', recurringController.getRecurringById);
recurringRouter.post('/', recurringController.createRecurring);
recurringRouter.patch('/:id', recurringController.updateRecurring);
recurringRouter.delete('/:id', recurringController.deleteRecurring);

export { recurringRouter };

// ─────────────────────────────────────────────────────────────

import { Router as AnalyticsRouter } from 'express';
import * as analyticsController from '../controllers/analyticsController.js';
import { analyticsLimiter } from '../middleware/rateLimiter.js';

const analyticsRouter = AnalyticsRouter();
analyticsRouter.use(protectRoute);
analyticsRouter.use(analyticsLimiter);
analyticsRouter.get('/dashboard', analyticsController.getDashboard);
analyticsRouter.get('/monthly', analyticsController.getMonthly);
analyticsRouter.get('/categories', analyticsController.getCategories);
analyticsRouter.get('/trends', analyticsController.getSpendingTrends);
analyticsRouter.get('/budget-vs-actual', analyticsController.getBudgetVsActual);
analyticsRouter.get('/net-worth', analyticsController.getNetWorth);
analyticsRouter.get('/top-merchants', analyticsController.getTopMerchants);
analyticsRouter.get('/year-to-date', analyticsController.getYearToDate);

export { analyticsRouter };
