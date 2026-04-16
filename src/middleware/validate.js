import { validationResult } from 'express-validator';
import { sendError } from '../utils/apiResponse.js';

/**
 * Runs after express-validator chain.
 * Collects errors and responds without calling next() on failure.
 */
export const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formatted = errors.array().map((e) => ({ field: e.path, message: e.msg }));
    return sendError(res, 422, 'Validation failed', formatted);
  }
  return next();
};
