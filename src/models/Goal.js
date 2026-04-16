import mongoose from 'mongoose';

const goalSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 500 },
    targetAmount: { type: Number, required: true, min: 1 },
    currentAmount: { type: Number, default: 0, min: 0 },
    targetDate: { type: Date, required: true },
    category: {
      type: String,
      enum: ['emergency_fund', 'vacation', 'house', 'car', 'education', 'retirement', 'other'],
      default: 'other',
    },
    color: { type: String, default: '#22c55e' },
    icon: { type: String, default: '🎯' },
    status: { type: String, enum: ['active', 'completed', 'paused', 'cancelled'], default: 'active' },
    contributions: [
      {
        amount: { type: Number, required: true },
        date: { type: Date, default: Date.now },
        note: String,
      },
    ],
    linkedAccount: { type: mongoose.Schema.Types.ObjectId, ref: 'Account' },
    autoContribute: {
      enabled: { type: Boolean, default: false },
      amount: Number,
      frequency: { type: String, enum: ['weekly', 'monthly'] },
    },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

goalSchema.virtual('progressPercent').get(function () {
  if (!this.targetAmount) return 0;
  return Math.min(100, Math.round((this.currentAmount / this.targetAmount) * 100));
});

goalSchema.virtual('remainingAmount').get(function () {
  return Math.max(0, this.targetAmount - this.currentAmount);
});

goalSchema.virtual('daysRemaining').get(function () {
  const diff = new Date(this.targetDate) - new Date();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
});

goalSchema.index({ user: 1, status: 1 });

const Goal = mongoose.model('Goal', goalSchema);
export default Goal;
