import nodemailer from 'nodemailer';
import logger from './logger.js';

const createTransporter = () =>
  nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: Number(process.env.EMAIL_PORT),
    secure: Number(process.env.EMAIL_PORT) === 465,
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  });

export const sendEmail = async ({ to, subject, html, text }) => {
  try {
    const transporter = createTransporter();
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to,
      subject,
      html,
      text,
    });
    logger.info(`Email sent → ${to} | messageId: ${info.messageId}`);
    return info;
  } catch (err) {
    logger.error(`Email failed → ${to}: ${err.message}`);
    throw err;
  }
};

// ── Templates ──────────────────────────────────────────────────

export const emailTemplates = {
  verification: (name, url) => ({
    subject: 'Verify your Finance Tracker account',
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:32px;background:#f9fafb;border-radius:12px">
        <h2 style="color:#1e293b">Welcome, ${name}! 👋</h2>
        <p style="color:#475569">Please verify your email address to activate your account.</p>
        <a href="${url}" style="display:inline-block;margin:16px 0;padding:12px 28px;background:#6366f1;color:#fff;border-radius:8px;text-decoration:none;font-weight:600">Verify Email</a>
        <p style="color:#94a3b8;font-size:13px">This link expires in 24 hours. If you did not create an account, you can safely ignore this email.</p>
      </div>`,
  }),

  passwordReset: (name, url) => ({
    subject: 'Reset your Finance Tracker password',
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:32px;background:#f9fafb;border-radius:12px">
        <h2 style="color:#1e293b">Password Reset Request</h2>
        <p style="color:#475569">Hi ${name}, click below to reset your password.</p>
        <a href="${url}" style="display:inline-block;margin:16px 0;padding:12px 28px;background:#ef4444;color:#fff;border-radius:8px;text-decoration:none;font-weight:600">Reset Password</a>
        <p style="color:#94a3b8;font-size:13px">This link expires in 10 minutes. If you did not request this, please ignore this email.</p>
      </div>`,
  }),

  budgetAlert: (name, category, spent, limit) => ({
    subject: `⚠️ Budget Alert – ${category}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:32px;background:#fff8f0;border-radius:12px;border:2px solid #fb923c">
        <h2 style="color:#c2410c">Budget Alert 🚨</h2>
        <p style="color:#475569">Hi ${name}, you've used <strong>${Math.round((spent / limit) * 100)}%</strong> of your <strong>${category}</strong> budget.</p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0">
          <tr><td style="padding:8px;color:#64748b">Spent</td><td style="padding:8px;font-weight:700;color:#ef4444">$${spent.toFixed(2)}</td></tr>
          <tr><td style="padding:8px;color:#64748b">Limit</td><td style="padding:8px;font-weight:700">$${limit.toFixed(2)}</td></tr>
        </table>
        <p style="color:#94a3b8;font-size:13px">Log in to Finance Tracker to review your spending.</p>
      </div>`,
  }),
};
