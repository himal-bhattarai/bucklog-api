import RecurringTransaction from '../models/RecurringTransaction.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

// GET /api/v1/recurring
export const getRecurring = async (req, res) => {
  try {
    const filter = { user: req.user._id };
    if (req.query.active !== undefined) filter.isActive = req.query.active === 'true';
    const items = await RecurringTransaction.find(filter).sort({ nextDueDate: 1 }).populate('account', 'name type');
    return sendSuccess(res, 200, 'Recurring transactions fetched', { recurring: items });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/v1/recurring/upcoming  (due in next 7 days)
export const getUpcoming = async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 7;
    const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    const items = await RecurringTransaction.find({
      user: req.user._id,
      isActive: true,
      nextDueDate: { $lte: until },
    }).sort({ nextDueDate: 1 });
    return sendSuccess(res, 200, 'Upcoming recurring transactions fetched', { upcoming: items });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/v1/recurring/:id
export const getRecurringById = async (req, res) => {
  try {
    const item = await RecurringTransaction.findOne({ _id: req.params.id, user: req.user._id });
    if (!item) return sendError(res, 404, 'Recurring transaction not found');
    return sendSuccess(res, 200, 'Recurring transaction fetched', { recurring: item });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/v1/recurring
export const createRecurring = async (req, res) => {
  try {
    const data = { ...req.body, user: req.user._id };
    // nextDueDate defaults to startDate if not provided
    if (!data.nextDueDate) data.nextDueDate = data.startDate;
    const item = await RecurringTransaction.create(data);
    return sendSuccess(res, 201, 'Recurring transaction created', { recurring: item });
  } catch (err) {
    return sendError(res, err.statusCode || 500, err.message);
  }
};

// PATCH /api/v1/recurring/:id
export const updateRecurring = async (req, res) => {
  try {
    const ALLOWED = ['name', 'amount', 'category', 'description', 'frequency', 'endDate', 'isActive', 'autoCreate', 'reminderDays', 'tags'];
    const updates = {};
    ALLOWED.forEach((f) => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

    const item = await RecurringTransaction.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      updates,
      { new: true, runValidators: true }
    );
    if (!item) return sendError(res, 404, 'Recurring transaction not found');
    return sendSuccess(res, 200, 'Recurring transaction updated', { recurring: item });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// DELETE /api/v1/recurring/:id
export const deleteRecurring = async (req, res) => {
  try {
    const item = await RecurringTransaction.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!item) return sendError(res, 404, 'Recurring transaction not found');
    return sendSuccess(res, 200, 'Recurring transaction deleted');
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};
