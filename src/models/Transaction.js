import mongoose from 'mongoose';

const CATEGORIES = {
  expense: [
    'Food & Dining', 'Housing', 'Transportation', 'Healthcare',
    'Entertainment', 'Shopping', 'Education', 'Travel',
    'Utilities', 'Personal Care', 'Subscriptions', 'Other',
  ],
  income: ['Salary', 'Freelance', 'Investment', 'Gift', 'Refund', 'Business', 'Other'],
  transfer: ['Transfer'],
};

const ALL_CATEGORIES = [...CATEGORIES.expense, ...CATEGORIES.income, ...CATEGORIES.transfer];

const transactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['income', 'expense', 'transfer'], required: true },
    amount: { type: Number, required: true, min: [0.01, 'Amount must be positive'] },
    currency: { type: String, default: 'USD', maxlength: 3 },
    category: { type: String, required: true, enum: ALL_CATEGORIES },
    subCategory: { type: String, trim: true, maxlength: 60 },
    description: { type: String, trim: true, maxlength: 255 },
    note: { type: String, trim: true, maxlength: 1000 },
    date: { type: Date, required: true, default: Date.now },
    account: { type: mongoose.Schema.Types.ObjectId, ref: 'Account' },
    tags: [{ type: String, trim: true, lowercase: true, maxlength: 30 }],
    attachments: [
      {
        filename: String,
        url: String,
        mimetype: String,
        size: Number,
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    location: {
      name: String,
      lat: Number,
      lng: Number,
    },
    isRecurring: { type: Boolean, default: false },
    recurringId: { type: mongoose.Schema.Types.ObjectId, ref: 'RecurringTransaction' },
    isSplit: { type: Boolean, default: false },
    splits: [
      {
        description: String,
        amount: Number,
        category: String,
      },
    ],
    status: { type: String, enum: ['completed', 'pending', 'cancelled'], default: 'completed' },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ── Compound indexes for analytics queries ─────────────────────
transactionSchema.index({ user: 1, date: -1 });
transactionSchema.index({ user: 1, type: 1, date: -1 });
transactionSchema.index({ user: 1, category: 1, date: -1 });
transactionSchema.index({ user: 1, tags: 1 });
transactionSchema.index({ date: -1 });

// ── Static helpers ─────────────────────────────────────────────
transactionSchema.statics.CATEGORIES = CATEGORIES;
transactionSchema.statics.ALL_CATEGORIES = ALL_CATEGORIES;

const Transaction = mongoose.model('Transaction', transactionSchema);
export default Transaction;
