import User from '../models/User.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

const ALLOWED_UPDATE_FIELDS = ['name', 'currency', 'timezone', 'monthlyIncome', 'notifications'];

// GET /api/v1/users/profile
export const getProfile = async (req, res) => {
  return sendSuccess(res, 200, 'Profile fetched', { user: req.user.toPublic() });
};

// PATCH /api/v1/users/profile
export const updateProfile = async (req, res) => {
  try {
    const updates = {};
    ALLOWED_UPDATE_FIELDS.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    if (Object.keys(updates).length === 0) {
      return sendError(res, 400, 'No valid fields to update');
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });

    return sendSuccess(res, 200, 'Profile updated', { user: user.toPublic() });
  } catch (err) {
    return sendError(res, err.statusCode || 500, err.message);
  }
};

// DELETE /api/v1/users/account
export const deleteAccount = async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { isActive: false });
    res.clearCookie('accessToken');
    res.clearCookie('refreshToken');
    return sendSuccess(res, 200, 'Account deactivated successfully');
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/v1/users/sessions
export const getSessions = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('+refreshTokens');
    const sessions = (user.refreshTokens || []).map((s) => ({
      id: s._id,
      createdAt: s.createdAt,
      userAgent: s.userAgent,
      ip: s.ip,
    }));
    return sendSuccess(res, 200, 'Sessions fetched', { sessions });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// DELETE /api/v1/users/sessions/:sessionId
export const revokeSession = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('+refreshTokens');
    user.refreshTokens = (user.refreshTokens || []).filter(
      (s) => s._id.toString() !== req.params.sessionId
    );
    await user.save({ validateBeforeSave: false });
    return sendSuccess(res, 200, 'Session revoked');
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// DELETE /api/v1/users/sessions  (revoke all except current)
export const revokeAllSessions = async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { refreshTokens: [] });
    res.clearCookie('accessToken');
    res.clearCookie('refreshToken');
    return sendSuccess(res, 200, 'All sessions revoked');
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};
