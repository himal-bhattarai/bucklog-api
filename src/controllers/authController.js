import * as authService from '../services/authService.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import { cookieOptions } from '../services/authService.js';
import logger from '../utils/logger.js';

const getOrigin = (req) => req.headers.origin || `${req.protocol}://${req.get('host')}`;

// POST /api/v1/auth/register
export const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const user = await authService.registerUser({ name, email, password }, getOrigin(req));
    return sendSuccess(res, 201, 'Registration successful. Please verify your email.', {
      user: user.toPublic(),
    });
  } catch (err) {
    return sendError(res, err.statusCode || 500, err.message);
  }
};

// POST /api/v1/auth/login
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const ip = req.ip;
    const userAgent = req.headers['user-agent'];
    const { user, accessToken, refreshToken } = await authService.loginUser(
      { email, password },
      { ip, userAgent }
    );

    res.cookie('accessToken', accessToken, cookieOptions(7));
    res.cookie('refreshToken', refreshToken, cookieOptions(30));

    return sendSuccess(res, 200, 'Login successful', {
      user: user.toPublic(),
      accessToken,
    });
  } catch (err) {
    return sendError(res, err.statusCode || 500, err.message);
  }
};

// POST /api/v1/auth/logout
export const logout = async (req, res) => {
  try {
    const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;
    await authService.logoutUser(req.user._id, refreshToken);
    res.clearCookie('accessToken');
    res.clearCookie('refreshToken');
    return sendSuccess(res, 200, 'Logged out successfully');
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/v1/auth/refresh-token
export const refreshToken = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken || req.body?.refreshToken;
    const { accessToken, user } = await authService.refreshAccessToken(token);
    res.cookie('accessToken', accessToken, cookieOptions(7));
    return sendSuccess(res, 200, 'Token refreshed', { accessToken, user: user.toPublic() });
  } catch (err) {
    return sendError(res, err.statusCode || 401, err.message);
  }
};

// GET /api/v1/auth/verify-email/:token
export const verifyEmail = async (req, res) => {
  try {
    await authService.verifyEmail(req.params.token);
    return sendSuccess(res, 200, 'Email verified successfully. You can now log in.');
  } catch (err) {
    return sendError(res, err.statusCode || 400, err.message);
  }
};

// POST /api/v1/auth/resend-verification
export const resendVerification = async (req, res) => {
  try {
    const { email } = req.body;
    await authService.forgotPassword(email, getOrigin(req)); // reuse logic
    return sendSuccess(res, 200, 'Verification email sent if account exists');
  } catch (err) {
    return sendSuccess(res, 200, 'Verification email sent if account exists'); // always 200
  }
};

// POST /api/v1/auth/forgot-password
export const forgotPassword = async (req, res) => {
  try {
    await authService.forgotPassword(req.body.email, getOrigin(req));
  } catch (err) {
    logger.warn(`Forgot password error: ${err.message}`);
  }
  // Always 200 to prevent email enumeration
  return sendSuccess(res, 200, 'If that email exists, a reset link has been sent.');
};

// PATCH /api/v1/auth/reset-password/:token
export const resetPassword = async (req, res) => {
  try {
    const user = await authService.resetPassword(req.params.token, req.body.password);
    const accessToken = authService.signAccessToken(user._id);
    res.cookie('accessToken', accessToken, cookieOptions(7));
    return sendSuccess(res, 200, 'Password reset successful', { accessToken });
  } catch (err) {
    return sendError(res, err.statusCode || 400, err.message);
  }
};

// PATCH /api/v1/auth/change-password
export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    await authService.changePassword(req.user._id, currentPassword, newPassword);
    res.clearCookie('accessToken');
    res.clearCookie('refreshToken');
    return sendSuccess(res, 200, 'Password changed. Please log in again.');
  } catch (err) {
    return sendError(res, err.statusCode || 400, err.message);
  }
};

// GET /api/v1/auth/me
export const getMe = async (req, res) => {
  return sendSuccess(res, 200, 'User fetched', { user: req.user.toPublic() });
};
