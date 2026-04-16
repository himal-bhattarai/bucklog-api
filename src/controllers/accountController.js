import Account from '../models/Account.js';
import Transaction from '../models/Transaction.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

// GET /api/v1/accounts
export const getAccounts = async (req, res) => {
  try {
    const accounts = await Account.find({ user: req.user._id, isActive: true }).sort({ isDefault: -1, name: 1 });
    const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);
    return sendSuccess(res, 200, 'Accounts fetched', { accounts, totalBalance });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/v1/accounts/:id
export const getAccount = async (req, res) => {
  try {
    const account = await Account.findOne({ _id: req.params.id, user: req.user._id });
    if (!account) return sendError(res, 404, 'Account not found');
    return sendSuccess(res, 200, 'Account fetched', { account });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/v1/accounts/:id/transactions
export const getAccountTransactions = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const skip = (page - 1) * limit;

    const account = await Account.findOne({ _id: req.params.id, user: req.user._id });
    if (!account) return sendError(res, 404, 'Account not found');

    const [transactions, total] = await Promise.all([
      Transaction.find({ account: account._id, user: req.user._id })
        .sort({ date: -1 })
        .skip(skip)
        .limit(limit),
      Transaction.countDocuments({ account: account._id, user: req.user._id }),
    ]);

    return sendSuccess(res, 200, 'Account transactions fetched', { account, transactions }, {
      page, limit, total, pages: Math.ceil(total / limit),
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/v1/accounts
export const createAccount = async (req, res) => {
  try {
    const data = { ...req.body, user: req.user._id };
    data.balance = data.initialBalance || 0;

    // Only one default account per user
    if (data.isDefault) {
      await Account.updateMany({ user: req.user._id }, { isDefault: false });
    }

    const account = await Account.create(data);
    return sendSuccess(res, 201, 'Account created', { account });
  } catch (err) {
    return sendError(res, err.statusCode || 500, err.message);
  }
};

// PATCH /api/v1/accounts/:id
export const updateAccount = async (req, res) => {
  try {
    const ALLOWED = ['name', 'institution', 'color', 'icon', 'isDefault', 'notes', 'creditLimit', 'interestRate'];
    const updates = {};
    ALLOWED.forEach((f) => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

    if (updates.isDefault) {
      await Account.updateMany({ user: req.user._id, _id: { $ne: req.params.id } }, { isDefault: false });
    }

    const account = await Account.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      updates,
      { new: true, runValidators: true }
    );
    if (!account) return sendError(res, 404, 'Account not found');
    return sendSuccess(res, 200, 'Account updated', { account });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// DELETE /api/v1/accounts/:id
export const deleteAccount = async (req, res) => {
  try {
    const account = await Account.findOne({ _id: req.params.id, user: req.user._id });
    if (!account) return sendError(res, 404, 'Account not found');

    const txCount = await Transaction.countDocuments({ account: account._id });
    if (txCount > 0) {
      return sendError(res, 400, `Cannot delete account with ${txCount} linked transactions. Deactivate it instead.`);
    }

    await account.deleteOne();
    return sendSuccess(res, 200, 'Account deleted');
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// PATCH /api/v1/accounts/:id/deactivate
export const deactivateAccount = async (req, res) => {
  try {
    const account = await Account.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { isActive: false },
      { new: true }
    );
    if (!account) return sendError(res, 404, 'Account not found');
    return sendSuccess(res, 200, 'Account deactivated', { account });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};
