import mongoose from 'mongoose';

const recurringSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    type: { type: String, enum: ['income', 'expense'], required: true },
    amount: { type: Number, required: true, min: 0.01 },
    category: { type: String, required: true },
    description: { type: String, trim: true, maxlength: 255 },
    frequency: {
      type: String,
      enum: ['daily', 'weekly', 'biweekly', 'monthly', 'quarterly', 'yearly'],
      required: true,
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    nextDueDate: { type: Date, required: true },
    lastProcessed: { type: Date },
    account: { type: mongoose.Schema.Types.ObjectId, ref: 'Account' },
    isActive: { type: Boolean, default: true },
    autoCreate: { type: Boolean, default: true }, // auto-create transaction
    reminderDays: { type: Number, default: 3 },   // remind N days before
    tags: [{ type: String, trim: true, lowercase: true }],
    totalCreated: { type: Number, default: 0 },
  },
  { timestamps: true }
);

recurringSchema.index({ user: 1, isActive: 1, nextDueDate: 1 });

const RecurringTransaction = mongoose.model('RecurringTransaction', recurringSchema);
export default RecurringTransaction;
