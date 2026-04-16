import Transaction from '../models/Transaction.js';
import Account from '../models/Account.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import { emitTransactionUpdate } from '../socket/socketHandler.js';
import mongoose from 'mongoose';

let _io = null;
export const setIo = (io) => { _io = io; };

// ── Build filter from query params ────────────────────────────
const buildFilter = (userId, query) => {
  const filter = { user: userId };
  if (query.type) filter.type = query.type;
  if (query.category) filter.category = query.category;
  if (query.account) filter.account = query.account;
  if (query.status) filter.status = query.status;
  if (query.tags) filter.tags = { $in: query.tags.split(',').map((t) => t.trim()) };

  if (query.search) {
    filter.$or = [
      { description: { $regex: query.search, $options: 'i' } },
      { note: { $regex: query.search, $options: 'i' } },
      { category: { $regex: query.search, $options: 'i' } },
    ];
  }

  if (query.startDate || query.endDate) {
    filter.date = {};
    if (query.startDate) filter.date.$gte = new Date(query.startDate);
    if (query.endDate) filter.date.$lte = new Date(query.endDate);
  }

  if (query.minAmount || query.maxAmount) {
    filter.amount = {};
    if (query.minAmount) filter.amount.$gte = Number(query.minAmount);
    if (query.maxAmount) filter.amount.$lte = Number(query.maxAmount);
  }

  return filter;
};

// GET /api/v1/transactions
export const getTransactions = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const sortField = req.query.sortBy || 'date';
    const sortOrder = req.query.order === 'asc' ? 1 : -1;

    const filter = buildFilter(req.user._id, req.query);

    const [transactions, total] = await Promise.all([
      Transaction.find(filter)
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit)
        .populate('account', 'name type currency'),
      Transaction.countDocuments(filter),
    ]);

    return sendSuccess(res, 200, 'Transactions fetched', { transactions }, {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/v1/transactions/:id
export const getTransaction = async (req, res) => {
  try {
    const tx = await Transaction.findOne({
      _id: req.params.id,
      user: req.user._id,
    }).populate('account', 'name type currency');

    if (!tx) return sendError(res, 404, 'Transaction not found');
    return sendSuccess(res, 200, 'Transaction fetched', { transaction: tx });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/v1/transactions
export const createTransaction = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const data = { ...req.body, user: req.user._id };
    const [tx] = await Transaction.create([data], { session });

    // Update account balance
    if (data.account) {
      const delta = data.type === 'income' ? data.amount : -data.amount;
      await Account.findOneAndUpdate(
        { _id: data.account, user: req.user._id },
        { $inc: { balance: delta } },
        { session }
      );
    }

    await session.commitTransaction();

    if (_io) emitTransactionUpdate(_io, req.user._id, 'created', tx);

    return sendSuccess(res, 201, 'Transaction created', { transaction: tx });
  } catch (err) {
    await session.abortTransaction();
    return sendError(res, err.statusCode || 500, err.message);
  } finally {
    session.endSession();
  }
};

// PATCH /api/v1/transactions/:id
export const updateTransaction = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const existing = await Transaction.findOne({ _id: req.params.id, user: req.user._id }).session(session);
    if (!existing) {
      await session.abortTransaction();
      return sendError(res, 404, 'Transaction not found');
    }

    // Reverse old account balance effect
    if (existing.account) {
      const oldDelta = existing.type === 'income' ? -existing.amount : existing.amount;
      await Account.findOneAndUpdate(
        { _id: existing.account, user: req.user._id },
        { $inc: { balance: oldDelta } },
        { session }
      );
    }

    const ALLOWED = ['amount', 'type', 'category', 'description', 'note', 'date', 'account', 'tags', 'status'];
    const updates = {};
    ALLOWED.forEach((f) => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

    const updated = await Transaction.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
      session,
    });

    // Apply new balance effect
    const newAccount = updates.account || existing.account;
    if (newAccount) {
      const newType = updates.type || existing.type;
      const newAmount = updates.amount || existing.amount;
      const newDelta = newType === 'income' ? newAmount : -newAmount;
      await Account.findOneAndUpdate(
        { _id: newAccount, user: req.user._id },
        { $inc: { balance: newDelta } },
        { session }
      );
    }

    await session.commitTransaction();
    if (_io) emitTransactionUpdate(_io, req.user._id, 'updated', updated);
    return sendSuccess(res, 200, 'Transaction updated', { transaction: updated });
  } catch (err) {
    await session.abortTransaction();
    return sendError(res, err.statusCode || 500, err.message);
  } finally {
    session.endSession();
  }
};

// DELETE /api/v1/transactions/:id
export const deleteTransaction = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const tx = await Transaction.findOne({ _id: req.params.id, user: req.user._id }).session(session);
    if (!tx) {
      await session.abortTransaction();
      return sendError(res, 404, 'Transaction not found');
    }

    if (tx.account) {
      const delta = tx.type === 'income' ? -tx.amount : tx.amount;
      await Account.findOneAndUpdate(
        { _id: tx.account, user: req.user._id },
        { $inc: { balance: delta } },
        { session }
      );
    }

    await tx.deleteOne({ session });
    await session.commitTransaction();
    if (_io) emitTransactionUpdate(_io, req.user._id, 'deleted', { _id: req.params.id });
    return sendSuccess(res, 200, 'Transaction deleted');
  } catch (err) {
    await session.abortTransaction();
    return sendError(res, 500, err.message);
  } finally {
    session.endSession();
  }
};

// DELETE /api/v1/transactions (bulk delete)
export const bulkDeleteTransactions = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return sendError(res, 400, 'ids array required');
    }
    const result = await Transaction.deleteMany({ _id: { $in: ids }, user: req.user._id });
    return sendSuccess(res, 200, `${result.deletedCount} transaction(s) deleted`, {
      deletedCount: result.deletedCount,
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/v1/transactions/categories
export const getCategories = (req, res) => {
  return sendSuccess(res, 200, 'Categories fetched', { categories: Transaction.CATEGORIES });
};

// GET /api/v1/transactions/tags
export const getAllTags = async (req, res) => {
  try {
    const tags = await Transaction.distinct('tags', { user: req.user._id });
    return sendSuccess(res, 200, 'Tags fetched', { tags: tags.filter(Boolean) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};
