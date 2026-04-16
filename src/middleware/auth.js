import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User from '../models/User.js';
import { sendError } from '../utils/apiResponse.js';
import logger from '../utils/logger.js';

// ── Verify access token ────────────────────────────────────────
export const protect = async (req, res, callback) => {
  let token;

  if (req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies?.accessToken) {
    token = req.cookies.accessToken;
  }

  if (!token) {
    return sendError(res, 401, 'Not authenticated. Please log in.');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return sendError(res, 401, 'Token expired. Please log in again.');
    }
    return sendError(res, 401, 'Invalid token. Please log in again.');
  }

  const user = await User.findById(decoded.id).select('+passwordChangedAt');
  if (!user || !user.isActive) {
    return sendError(res, 401, 'User no longer exists or is inactive.');
  }

  if (user.changedPasswordAfter(decoded.iat)) {
    return sendError(res, 401, 'Password recently changed. Please log in again.');
  }

  req.user = user;
  if (typeof callback === 'function') return callback();
  return undefined;
};

// ── Express-compatible wrapper (avoids "next is not a function") ──
export const protectRoute = (req, res, next) => {
  protect(req, res, next).catch((err) => {
    logger.error(`Auth middleware error: ${err.message}`);
    sendError(res, 500, 'Authentication error');
  });
};

// ── Role guard ─────────────────────────────────────────────────
export const restrictTo =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return sendError(res, 403, 'You do not have permission to perform this action.');
    }
    return next();
  };

// ── Optional auth (attach user if token present, don't block) ─
export const optionalAuth = async (req, res, next) => {
  let token;
  if (req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies?.accessToken) {
    token = req.cookies.accessToken;
  }

  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id);
      if (user && user.isActive) req.user = user;
    } catch (_) {
      // silently ignore
    }
  }
  next();
};
