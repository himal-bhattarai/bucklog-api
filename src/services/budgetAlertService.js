import cron from 'node-cron';
import { startOfMonth, endOfMonth } from 'date-fns';
import Budget from '../models/Budget.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import RecurringTransaction from '../models/RecurringTransaction.js';
import { sendEmail, emailTemplates } from '../utils/email.js';
import logger from '../utils/logger.js';

// ── Check budget thresholds (runs every hour) ──────────────────
export const checkBudgetAlerts = async (io = null) => {
  try {
    const now = new Date();
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);

    const budgets = await Budget.find({ isActive: true, alertSent: false }).populate('user', 'name email notifications');

    for (const budget of budgets) {
      const user = budget.user;
      if (!user?.notifications?.budgetAlerts) continue;

      const [result] = await Transaction.aggregate([
        {
          $match: {
            user: user._id,
            category: budget.category,
            type: 'expense',
            date: { $gte: monthStart, $lte: monthEnd },
            status: 'completed',
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]);

      const spent = result?.total || 0;
      const percentage = (spent / budget.amount) * 100;

      if (percentage >= budget.alertThreshold) {
        // Emit real-time alert
        if (io) {
          io.to(`user:${user._id}`).emit('budget:alert', {
            budgetId: budget._id,
            category: budget.category,
            spent,
            limit: budget.amount,
            percentage: Math.round(percentage),
          });
        }

        // Send email alert
        if (user.notifications.email) {
          try {
            const { subject, html } = emailTemplates.budgetAlert(
              user.name,
              budget.category,
              spent,
              budget.amount
            );
            await sendEmail({ to: user.email, subject, html });
          } catch (e) {
            logger.warn(`Budget alert email failed: ${e.message}`);
          }
        }

        budget.alertSent = true;
        await budget.save();
        logger.info(`Budget alert sent → user:${user._id} category:${budget.category}`);
      }
    }

    // Reset alertSent at start of new month (next day check)
    await Budget.updateMany(
      { alertSent: true, isActive: true },
      [
        {
          $set: {
            alertSent: {
              $cond: [{ $lt: [now, monthStart] }, false, '$alertSent'],
            },
          },
        },
      ]
    );
  } catch (err) {
    logger.error(`Budget alert check failed: ${err.message}`);
  }
};

// ── Process recurring transactions (runs daily at midnight) ────
export const processRecurringTransactions = async (io = null) => {
  try {
    const now = new Date();
    const dueItems = await RecurringTransaction.find({
      isActive: true,
      autoCreate: true,
      nextDueDate: { $lte: now },
    });

    logger.info(`Processing ${dueItems.length} recurring transactions`);

    for (const item of dueItems) {
      try {
        const Transaction = (await import('../models/Transaction.js')).default;
        const tx = await Transaction.create({
          user: item.user,
          type: item.type,
          amount: item.amount,
          category: item.category,
          description: item.description || item.name,
          date: item.nextDueDate,
          account: item.account,
          tags: item.tags,
          isRecurring: true,
          recurringId: item._id,
          status: 'completed',
        });

        // Advance nextDueDate
        const next = new Date(item.nextDueDate);
        switch (item.frequency) {
          case 'daily':    next.setDate(next.getDate() + 1); break;
          case 'weekly':   next.setDate(next.getDate() + 7); break;
          case 'biweekly': next.setDate(next.getDate() + 14); break;
          case 'monthly':  next.setMonth(next.getMonth() + 1); break;
          case 'quarterly':next.setMonth(next.getMonth() + 3); break;
          case 'yearly':   next.setFullYear(next.getFullYear() + 1); break;
        }

        item.nextDueDate = next;
        item.lastProcessed = now;
        item.totalCreated += 1;

        if (item.endDate && next > item.endDate) item.isActive = false;
        await item.save();

        if (io) {
          io.to(`user:${item.user}`).emit('transaction:recurring', {
            transaction: tx,
            recurringName: item.name,
          });
        }
      } catch (e) {
        logger.error(`Recurring tx error [${item._id}]: ${e.message}`);
      }
    }
  } catch (err) {
    logger.error(`Recurring transactions processing failed: ${err.message}`);
  }
};

// ── Register cron jobs ─────────────────────────────────────────
export const startCronJobs = (io = null) => {
  // Budget alerts – every hour
  cron.schedule('0 * * * *', () => {
    logger.info('Cron: checking budget alerts');
    checkBudgetAlerts(io);
  });

  // Recurring transactions – daily at 00:05
  cron.schedule('5 0 * * *', () => {
    logger.info('Cron: processing recurring transactions');
    processRecurringTransactions(io);
  });

  // Reset monthly budget alertSent flags – 1st of each month at 00:01
  cron.schedule('1 0 1 * *', async () => {
    logger.info('Cron: resetting monthly budget alert flags');
    await Budget.updateMany({ alertSent: true }, { alertSent: false });
  });

  logger.info('Cron jobs started ✓');
};
