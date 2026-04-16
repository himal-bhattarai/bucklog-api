/**
 * Sends a standardised success JSON response.
 * @param {import('express').Response} res
 * @param {number} statusCode
 * @param {string} message
 * @param {*} data
 * @param {object} meta  – optional pagination / extra metadata
 */
export const sendSuccess = (res, statusCode = 200, message = 'Success', data = null, meta = {}) => {
  const payload = { status: 'success', message };
  if (data !== null) payload.data = data;
  if (Object.keys(meta).length) payload.meta = meta;
  return res.status(statusCode).json(payload);
};

/**
 * Sends a standardised error JSON response (no throw – just respond).
 */
export const sendError = (res, statusCode = 500, message = 'Something went wrong', errors = null) => {
  const payload = { status: 'error', message };
  if (errors) payload.errors = errors;
  return res.status(statusCode).json(payload);
};
