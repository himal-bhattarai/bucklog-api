import rateLimit from 'express-rate-limit';
import { sendError } from '../utils/apiResponse.js';

const makeHandler = (message) => (req, res) => sendError(res, 429, message);

export const globalLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  handler: makeHandler('Too many requests. Please try again later.'),
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: makeHandler('Too many authentication attempts. Please try again in 15 minutes.'),
});

export const analyticsLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: makeHandler('Analytics rate limit exceeded. Slow down.'),
});
