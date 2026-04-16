import Goal from '../models/Goal.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

// GET /api/v1/goals
export const getGoals = async (req, res) => {
  try {
    const filter = { user: req.user._id };
    if (req.query.status) filter.status = req.query.status;
    const goals = await Goal.find(filter).sort({ targetDate: 1 });
    return sendSuccess(res, 200, 'Goals fetched', { goals });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/v1/goals/:id
export const getGoal = async (req, res) => {
  try {
    const goal = await Goal.findOne({ _id: req.params.id, user: req.user._id });
    if (!goal) return sendError(res, 404, 'Goal not found');
    return sendSuccess(res, 200, 'Goal fetched', { goal });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/v1/goals
export const createGoal = async (req, res) => {
  try {
    const goal = await Goal.create({ ...req.body, user: req.user._id });
    return sendSuccess(res, 201, 'Goal created', { goal });
  } catch (err) {
    return sendError(res, err.statusCode || 500, err.message);
  }
};

// PATCH /api/v1/goals/:id
export const updateGoal = async (req, res) => {
  try {
    const ALLOWED = ['name', 'description', 'targetAmount', 'targetDate', 'category', 'color', 'icon', 'status', 'linkedAccount', 'autoContribute'];
    const updates = {};
    ALLOWED.forEach((f) => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

    const goal = await Goal.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      updates,
      { new: true, runValidators: true }
    );
    if (!goal) return sendError(res, 404, 'Goal not found');
    return sendSuccess(res, 200, 'Goal updated', { goal });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/v1/goals/:id/contribute
export const contributeToGoal = async (req, res) => {
  try {
    const { amount, note } = req.body;
    if (!amount || amount <= 0) return sendError(res, 400, 'Valid contribution amount required');

    const goal = await Goal.findOne({ _id: req.params.id, user: req.user._id });
    if (!goal) return sendError(res, 404, 'Goal not found');
    if (goal.status !== 'active') return sendError(res, 400, 'Goal is not active');

    goal.currentAmount = Math.min(goal.targetAmount, goal.currentAmount + amount);
    goal.contributions.push({ amount, note, date: new Date() });

    if (goal.currentAmount >= goal.targetAmount) {
      goal.status = 'completed';
    }

    await goal.save();
    return sendSuccess(res, 200, 'Contribution added', { goal });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// DELETE /api/v1/goals/:id
export const deleteGoal = async (req, res) => {
  try {
    const goal = await Goal.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!goal) return sendError(res, 404, 'Goal not found');
    return sendSuccess(res, 200, 'Goal deleted');
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};
