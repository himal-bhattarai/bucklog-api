import * as analyticsService from '../services/analyticsService.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import { startOfMonth, endOfMonth, subMonths } from 'date-fns';

const defaultRange = () => ({
  startDate: startOfMonth(subMonths(new Date(), 0)).toISOString(),
  endDate: endOfMonth(new Date()).toISOString(),
});

// GET /api/v1/analytics/dashboard
export const getDashboard = async (req, res) => {
  try {
    const data = await analyticsService.getDashboardSummary(req.user._id);
    return sendSuccess(res, 200, 'Dashboard summary fetched', data);
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/v1/analytics/monthly?months=6
export const getMonthly = async (req, res) => {
  try {
    const months = Math.min(24, Math.max(1, parseInt(req.query.months) || 6));
    const data = await analyticsService.getMonthlyBreakdown(req.user._id, months);
    return sendSuccess(res, 200, 'Monthly breakdown fetched', { monthly: data });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/v1/analytics/categories?type=expense&startDate=&endDate=
export const getCategories = async (req, res) => {
  try {
    const { type = 'expense', startDate, endDate } = req.query;
    const range = { startDate, endDate, ...(!startDate && !endDate ? defaultRange() : {}) };
    const data = await analyticsService.getCategoryBreakdown(req.user._id, type, range.startDate, range.endDate);
    return sendSuccess(res, 200, 'Category breakdown fetched', { categories: data });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/v1/analytics/trends?startDate=&endDate=
export const getSpendingTrends = async (req, res) => {
  try {
    const { startDate, endDate } = { ...defaultRange(), ...req.query };
    const data = await analyticsService.getSpendingTrends(req.user._id, startDate, endDate);
    return sendSuccess(res, 200, 'Spending trends fetched', { trends: data });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/v1/analytics/budget-vs-actual
export const getBudgetVsActual = async (req, res) => {
  try {
    const data = await analyticsService.getBudgetVsActual(req.user._id);
    return sendSuccess(res, 200, 'Budget vs actual fetched', { budgets: data });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/v1/analytics/net-worth?months=12
export const getNetWorth = async (req, res) => {
  try {
    const months = Math.min(36, Math.max(1, parseInt(req.query.months) || 12));
    const data = await analyticsService.getNetWorthHistory(req.user._id, months);
    return sendSuccess(res, 200, 'Net worth history fetched', { netWorth: data });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/v1/analytics/top-merchants?limit=10&startDate=&endDate=
export const getTopMerchants = async (req, res) => {
  try {
    const { startDate, endDate } = { ...defaultRange(), ...req.query };
    const limit = Math.min(50, parseInt(req.query.limit) || 10);
    const data = await analyticsService.getTopMerchants(req.user._id, limit, startDate, endDate);
    return sendSuccess(res, 200, 'Top merchants fetched', { merchants: data });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/v1/analytics/year-to-date
export const getYearToDate = async (req, res) => {
  try {
    const data = await analyticsService.getYearToDate(req.user._id);
    return sendSuccess(res, 200, 'Year-to-date data fetched', data);
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};
