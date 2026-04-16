import mongoose from 'mongoose';

const accountSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    type: {
      type: String,
      enum: ['checking', 'savings', 'credit_card', 'investment', 'cash', 'loan', 'other'],
      required: true,
    },
    balance: { type: Number, default: 0 },
    initialBalance: { type: Number, default: 0 },
    currency: { type: String, default: 'USD', maxlength: 3 },
    institution: { type: String, trim: true, maxlength: 100 },
    accountNumber: { type: String, trim: true, maxlength: 30 }, // last 4 digits only
    color: { type: String, default: '#6366f1' },
    icon: { type: String, default: '🏦' },
    isDefault: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    creditLimit: { type: Number }, // for credit cards
    interestRate: { type: Number }, // APR %
    notes: { type: String, maxlength: 500 },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

accountSchema.index({ user: 1, isActive: 1 });

// Virtual: available credit (for credit cards)
accountSchema.virtual('availableCredit').get(function () {
  if (this.type === 'credit_card' && this.creditLimit) {
    return this.creditLimit - Math.abs(this.balance);
  }
  return null;
});

const Account = mongoose.model('Account', accountSchema);
export default Account;
