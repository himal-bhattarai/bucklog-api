import mongoose from 'mongoose';

const budgetSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, required: true },
    amount: { type: Number, required: true, min: [1, 'Budget must be at least 1'] },
    period: { type: String, enum: ['weekly', 'monthly', 'yearly'], default: 'monthly' },
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    color: { type: String, default: '#6366f1' },
    icon: { type: String, default: '💰' },
    alertThreshold: { type: Number, default: 80, min: 1, max: 100 },
    alertSent: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    rollover: { type: Boolean, default: false }, // carry unused to next period
    notes: { type: String, maxlength: 500 },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

budgetSchema.index({ user: 1, category: 1, period: 1 });
budgetSchema.index({ user: 1, isActive: 1 });

const Budget = mongoose.model('Budget', budgetSchema);
export default Budget;
