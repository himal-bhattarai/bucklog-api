import Budget from '../models/Budget.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import { getBudgetVsActual } from '../services/analyticsService.js';

// GET /api/v1/budgets
export const getBudgets = async (req, res) => {
  try {
    const filter = { user: req.user._id };
    if (req.query.active !== undefined) filter.isActive = req.query.active === 'true';
    if (req.query.period) filter.period = req.query.period;

    const budgets = await Budget.find(filter).sort({ createdAt: -1 });
    return sendSuccess(res, 200, 'Budgets fetched', { budgets });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/v1/budgets/vs-actual
export const getBudgetsVsActual = async (req, res) => {
  try {
    const data = await getBudgetVsActual(req.user._id);
    return sendSuccess(res, 200, 'Budget vs actual fetched', { budgets: data });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/v1/budgets/:id
export const getBudget = async (req, res) => {
  try {
    const budget = await Budget.findOne({ _id: req.params.id, user: req.user._id });
    if (!budget) return sendError(res, 404, 'Budget not found');
    return sendSuccess(res, 200, 'Budget fetched', { budget });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/v1/budgets
export const createBudget = async (req, res) => {
  try {
    const budget = await Budget.create({ ...req.body, user: req.user._id });
    return sendSuccess(res, 201, 'Budget created', { budget });
  } catch (err) {
    return sendError(res, err.statusCode || 500, err.message);
  }
};

// PATCH /api/v1/budgets/:id
export const updateBudget = async (req, res) => {
  try {
    const ALLOWED = ['name', 'amount', 'period', 'alertThreshold', 'color', 'icon', 'isActive', 'rollover', 'notes'];
    const updates = {};
    ALLOWED.forEach((f) => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

    const budget = await Budget.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      updates,
      { new: true, runValidators: true }
    );
    if (!budget) return sendError(res, 404, 'Budget not found');
    return sendSuccess(res, 200, 'Budget updated', { budget });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// DELETE /api/v1/budgets/:id
export const deleteBudget = async (req, res) => {
  try {
    const budget = await Budget.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!budget) return sendError(res, 404, 'Budget not found');
    return sendSuccess(res, 200, 'Budget deleted');
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};
