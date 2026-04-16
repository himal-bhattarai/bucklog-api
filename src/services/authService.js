import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User from '../models/User.js';
import { sendEmail, emailTemplates } from '../utils/email.js';
import logger from '../utils/logger.js';

// ── Token generators ───────────────────────────────────────────
export const signAccessToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

export const signRefreshToken = (id) =>
  jwt.sign({ id }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  });

export const cookieOptions = (maxAgeDays = 7) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: maxAgeDays * 24 * 60 * 60 * 1000,
});

// ── Register ───────────────────────────────────────────────────
export const registerUser = async ({ name, email, password }, origin) => {
  const existing = await User.findOne({ email });
  if (existing) {
    const err = new Error('Email already in use');
    err.statusCode = 409;
    throw err;
  }

  const user = await User.create({ name, email, password });
  const rawToken = user.createEmailVerificationToken();
  await user.save({ validateBeforeSave: false });

  const verifyUrl = `${origin}/api/v1/auth/verify-email/${rawToken}`;

  try {
    const { subject, html } = emailTemplates.verification(name, verifyUrl);
    await sendEmail({ to: email, subject, html });
  } catch (e) {
    logger.warn(`Verification email failed for ${email}: ${e.message}`);
  }

  return user;
};

// ── Login ──────────────────────────────────────────────────────
export const loginUser = async ({ email, password }, { ip, userAgent }) => {
  const user = await User.findOne({ email }).select(
    '+password +loginAttempts +lockUntil +refreshTokens'
  );

  if (!user) {
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }

  if (user.isLocked) {
    const err = new Error('Account temporarily locked due to multiple failed attempts. Try again in 30 minutes.');
    err.statusCode = 423;
    throw err;
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    await user.incLoginAttempts();
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }

  await user.resetLoginAttempts();

  const accessToken = signAccessToken(user._id);
  const refreshToken = signRefreshToken(user._id);

  // Store hashed refresh token
  const hashedRefresh = crypto.createHash('sha256').update(refreshToken).digest('hex');
  user.refreshTokens = (user.refreshTokens || [])
    .filter((t) => new Date(t.createdAt).getTime() > Date.now() - 30 * 24 * 60 * 60 * 1000)
    .slice(-4); // keep last 4 sessions
  user.refreshTokens.push({ token: hashedRefresh, ip, userAgent });
  await user.save({ validateBeforeSave: false });

  return { user, accessToken, refreshToken };
};

// ── Refresh tokens ─────────────────────────────────────────────
export const refreshAccessToken = async (refreshToken) => {
  if (!refreshToken) {
    const err = new Error('No refresh token provided');
    err.statusCode = 401;
    throw err;
  }

  let decoded;
  try {
    decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
  } catch (_) {
    const err = new Error('Invalid or expired refresh token');
    err.statusCode = 401;
    throw err;
  }

  const user = await User.findById(decoded.id).select('+refreshTokens');
  if (!user) {
    const err = new Error('User not found');
    err.statusCode = 401;
    throw err;
  }

  const hashed = crypto.createHash('sha256').update(refreshToken).digest('hex');
  const tokenEntry = user.refreshTokens?.find((t) => t.token === hashed);
  if (!tokenEntry) {
    const err = new Error('Refresh token revoked or not found');
    err.statusCode = 401;
    throw err;
  }

  const newAccessToken = signAccessToken(user._id);
  return { accessToken: newAccessToken, user };
};

// ── Logout ─────────────────────────────────────────────────────
export const logoutUser = async (userId, refreshToken) => {
  if (!refreshToken) return;
  const user = await User.findById(userId).select('+refreshTokens');
  if (!user) return;
  const hashed = crypto.createHash('sha256').update(refreshToken).digest('hex');
  user.refreshTokens = (user.refreshTokens || []).filter((t) => t.token !== hashed);
  await user.save({ validateBeforeSave: false });
};

// ── Email verification ─────────────────────────────────────────
export const verifyEmail = async (rawToken) => {
  const hashed = crypto.createHash('sha256').update(rawToken).digest('hex');
  const user = await User.findOne({
    emailVerificationToken: hashed,
    emailVerificationExpires: { $gt: Date.now() },
  }).select('+emailVerificationToken +emailVerificationExpires');

  if (!user) {
    const err = new Error('Token is invalid or has expired');
    err.statusCode = 400;
    throw err;
  }

  user.isEmailVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpires = undefined;
  await user.save({ validateBeforeSave: false });
  return user;
};

// ── Forgot password ────────────────────────────────────────────
export const forgotPassword = async (email, origin) => {
  const user = await User.findOne({ email });
  if (!user) return; // silent — don't reveal if email exists

  const rawToken = user.createPasswordResetToken();
  await user.save({ validateBeforeSave: false });

  const resetUrl = `${origin}/reset-password/${rawToken}`;
  try {
    const { subject, html } = emailTemplates.passwordReset(user.name, resetUrl);
    await sendEmail({ to: user.email, subject, html });
  } catch (e) {
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save({ validateBeforeSave: false });
    throw e;
  }
};

// ── Reset password ─────────────────────────────────────────────
export const resetPassword = async (rawToken, newPassword) => {
  const hashed = crypto.createHash('sha256').update(rawToken).digest('hex');
  const user = await User.findOne({
    passwordResetToken: hashed,
    passwordResetExpires: { $gt: Date.now() },
  }).select('+passwordResetToken +passwordResetExpires +refreshTokens');

  if (!user) {
    const err = new Error('Token is invalid or has expired');
    err.statusCode = 400;
    throw err;
  }

  user.password = newPassword;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.refreshTokens = []; // invalidate all sessions
  await user.save();
  return user;
};

// ── Change password ────────────────────────────────────────────
export const changePassword = async (userId, currentPassword, newPassword) => {
  const user = await User.findById(userId).select('+password +refreshTokens');
  if (!user) {
    const err = new Error('User not found');
    err.statusCode = 404;
    throw err;
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    const err = new Error('Current password is incorrect');
    err.statusCode = 401;
    throw err;
  }

  user.password = newPassword;
  user.refreshTokens = [];
  await user.save();
  return user;
};
