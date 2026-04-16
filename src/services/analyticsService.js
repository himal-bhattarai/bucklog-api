import Transaction from '../models/Transaction.js';
import Budget from '../models/Budget.js';
import Account from '../models/Account.js';
import Goal from '../models/Goal.js';
import { startOfMonth, endOfMonth, subMonths, startOfYear, endOfYear, format } from 'date-fns';

// ── Dashboard summary ──────────────────────────────────────────
export const getDashboardSummary = async (userId) => {
  const now = new Date();
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);
  const prevMonthStart = startOfMonth(subMonths(now, 1));
  const prevMonthEnd = endOfMonth(subMonths(now, 1));

  const [currentMonth, prevMonth, accounts, goals] = await Promise.all([
    Transaction.aggregate([
      { $match: { user: userId, date: { $gte: monthStart, $lte: monthEnd }, status: 'completed' } },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]),
    Transaction.aggregate([
      { $match: { user: userId, date: { $gte: prevMonthStart, $lte: prevMonthEnd }, status: 'completed' } },
      { $group: { _id: '$type', total: { $sum: '$amount' } } },
    ]),
    Account.find({ user: userId, isActive: true }),
    Goal.find({ user: userId, status: 'active' }),
  ]);

  const toMap = (arr) => arr.reduce((acc, { _id, total, count }) => ({ ...acc, [_id]: { total, count } }), {});
  const curr = toMap(currentMonth);
  const prev = toMap(prevMonth);

  const income = curr.income?.total || 0;
  const expense = curr.expense?.total || 0;
  const prevIncome = prev.income?.total || 0;
  const prevExpense = prev.expense?.total || 0;

  const netWorth = accounts.reduce((sum, a) => sum + a.balance, 0);
  const totalBalance = accounts.filter((a) => a.type !== 'credit_card').reduce((sum, a) => sum + a.balance, 0);

  return {
    currentMonth: {
      income,
      expense,
      net: income - expense,
      savingsRate: income > 0 ? Math.round(((income - expense) / income) * 100) : 0,
      transactionCount: (curr.income?.count || 0) + (curr.expense?.count || 0),
    },
    trends: {
      incomeChange: prevIncome > 0 ? Math.round(((income - prevIncome) / prevIncome) * 100) : null,
      expenseChange: prevExpense > 0 ? Math.round(((expense - prevExpense) / prevExpense) * 100) : null,
    },
    netWorth,
    totalBalance,
    accountCount: accounts.length,
    activeGoals: goals.length,
    goalsProgress: goals.map((g) => ({
      id: g._id,
      name: g.name,
      progress: g.progressPercent,
      target: g.targetAmount,
      current: g.currentAmount,
    })),
  };
};

// ── Monthly breakdown (last N months) ─────────────────────────
export const getMonthlyBreakdown = async (userId, months = 6) => {
  const end = endOfMonth(new Date());
  const start = startOfMonth(subMonths(new Date(), months - 1));

  const data = await Transaction.aggregate([
    { $match: { user: userId, date: { $gte: start, $lte: end }, status: 'completed' } },
    {
      $group: {
        _id: {
          year: { $year: '$date' },
          month: { $month: '$date' },
          type: '$type',
        },
        total: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } },
  ]);

  // Build a full month grid
  const grid = {};
  for (let i = months - 1; i >= 0; i--) {
    const d = subMonths(new Date(), i);
    const key = format(d, 'yyyy-MM');
    grid[key] = { month: key, label: format(d, 'MMM yyyy'), income: 0, expense: 0, net: 0 };
  }

  data.forEach(({ _id, total }) => {
    const key = `${_id.year}-${String(_id.month).padStart(2, '0')}`;
    if (grid[key] && _id.type !== 'transfer') {
      grid[key][_id.type] += total;
    }
  });

  return Object.values(grid).map((m) => ({ ...m, net: m.income - m.expense }));
};

// ── Category breakdown ─────────────────────────────────────────
export const getCategoryBreakdown = async (userId, type = 'expense', startDate, endDate) => {
  const data = await Transaction.aggregate([
    {
      $match: {
        user: userId,
        type,
        date: { $gte: new Date(startDate), $lte: new Date(endDate) },
        status: 'completed',
      },
    },
    {
      $group: {
        _id: '$category',
        total: { $sum: '$amount' },
        count: { $sum: 1 },
        avgAmount: { $avg: '$amount' },
      },
    },
    { $sort: { total: -1 } },
  ]);

  const grandTotal = data.reduce((s, d) => s + d.total, 0);
  return data.map((d) => ({
    category: d._id,
    total: d.total,
    count: d.count,
    avgAmount: Math.round(d.avgAmount * 100) / 100,
    percentage: grandTotal > 0 ? Math.round((d.total / grandTotal) * 1000) / 10 : 0,
  }));
};

// ── Spending trends (daily over a period) ──────────────────────
export const getSpendingTrends = async (userId, startDate, endDate) => {
  const data = await Transaction.aggregate([
    {
      $match: {
        user: userId,
        type: 'expense',
        date: { $gte: new Date(startDate), $lte: new Date(endDate) },
        status: 'completed',
      },
    },
    {
      $group: {
        _id: {
          year: { $year: '$date' },
          month: { $month: '$date' },
          day: { $dayOfMonth: '$date' },
        },
        total: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } },
  ]);

  return data.map(({ _id, total, count }) => ({
    date: `${_id.year}-${String(_id.month).padStart(2, '0')}-${String(_id.day).padStart(2, '0')}`,
    total,
    count,
  }));
};

// ── Budget vs actual ───────────────────────────────────────────
export const getBudgetVsActual = async (userId) => {
  const now = new Date();
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);

  const [budgets, actuals] = await Promise.all([
    Budget.find({ user: userId, isActive: true }),
    Transaction.aggregate([
      {
        $match: {
          user: userId,
          type: 'expense',
          date: { $gte: monthStart, $lte: monthEnd },
          status: 'completed',
        },
      },
      { $group: { _id: '$category', spent: { $sum: '$amount' } } },
    ]),
  ]);

  const spentMap = actuals.reduce((acc, { _id, spent }) => ({ ...acc, [_id]: spent }), {});

  return budgets.map((b) => {
    const spent = spentMap[b.category] || 0;
    const remaining = b.amount - spent;
    const percentage = Math.round((spent / b.amount) * 100);
    return {
      budgetId: b._id,
      name: b.name,
      category: b.category,
      budgeted: b.amount,
      spent,
      remaining,
      percentage,
      status: percentage >= 100 ? 'exceeded' : percentage >= b.alertThreshold ? 'warning' : 'ok',
      color: b.color,
      icon: b.icon,
    };
  });
};

// ── Net worth over time ────────────────────────────────────────
export const getNetWorthHistory = async (userId, months = 12) => {
  const accounts = await Account.find({ user: userId, isActive: true });
  const end = endOfMonth(new Date());
  const start = startOfMonth(subMonths(new Date(), months - 1));

  const transactions = await Transaction.find({
    user: userId,
    date: { $gte: start, $lte: end },
    status: 'completed',
  }).sort({ date: 1 });

  // Build per-month net-worth by walking transactions backward from current balances
  const currentNetWorth = accounts.reduce((s, a) => s + a.balance, 0);
  const result = [];

  for (let i = 0; i < months; i++) {
    const d = subMonths(new Date(), i);
    const monthKey = format(d, 'yyyy-MM');
    const monthEndDate = endOfMonth(d);

    const netChange = transactions
      .filter((t) => new Date(t.date) > monthEndDate)
      .reduce((sum, t) => {
        if (t.type === 'income') return sum - t.amount;
        if (t.type === 'expense') return sum + t.amount;
        return sum;
      }, 0);

    result.unshift({ month: monthKey, label: format(d, 'MMM yyyy'), netWorth: currentNetWorth + netChange });
  }

  return result;
};

// ── Top spending merchants / descriptions ──────────────────────
export const getTopMerchants = async (userId, limit = 10, startDate, endDate) => {
  return Transaction.aggregate([
    {
      $match: {
        user: userId,
        type: 'expense',
        description: { $ne: null, $ne: '' },
        date: { $gte: new Date(startDate), $lte: new Date(endDate) },
        status: 'completed',
      },
    },
    {
      $group: {
        _id: '$description',
        total: { $sum: '$amount' },
        count: { $sum: 1 },
        lastDate: { $max: '$date' },
        categories: { $addToSet: '$category' },
      },
    },
    { $sort: { total: -1 } },
    { $limit: limit },
    {
      $project: {
        merchant: '$_id',
        total: 1,
        count: 1,
        lastDate: 1,
        category: { $arrayElemAt: ['$categories', 0] },
      },
    },
  ]);
};

// ── Income vs expense year-to-date ────────────────────────────
export const getYearToDate = async (userId) => {
  const yearStart = startOfYear(new Date());
  const now = new Date();

  const data = await Transaction.aggregate([
    { $match: { user: userId, date: { $gte: yearStart, $lte: now }, status: 'completed' } },
    { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);

  const map = data.reduce((acc, { _id, total, count }) => ({ ...acc, [_id]: { total, count } }), {});
  const income = map.income?.total || 0;
  const expense = map.expense?.total || 0;

  return {
    income,
    expense,
    net: income - expense,
    savingsRate: income > 0 ? Math.round(((income - expense) / income) * 100) : 0,
    transactionCount: (map.income?.count || 0) + (map.expense?.count || 0),
    period: { start: yearStart, end: now },
  };
};
