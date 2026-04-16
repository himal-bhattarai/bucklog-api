import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';
import { globalLimiter } from './middleware/rateLimiter.js';
import errorHandler from './middleware/errorHandler.js';
import logger from './utils/logger.js';

// Routes
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import {
  budgetRouter,
  accountRouter,
  goalRouter,
  recurringRouter,
  analyticsRouter,
} from './routes/index.js';

const createApp = () => {
  const app = express();

  // ── Security headers ─────────────────────────────────────────
  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }));

  // ── CORS ─────────────────────────────────────────────────────
  app.use(cors({
    origin: (origin, callback) => {
      const allowed = (process.env.CLIENT_URL || 'http://localhost:3000').split(',');
      if (!origin || allowed.includes(origin)) return callback(null, true);
      callback(new Error(`CORS policy: origin ${origin} not allowed`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }));

  // ── Body parsing & sanitization ───────────────────────────────
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(cookieParser(process.env.COOKIE_SECRET));
  app.use(mongoSanitize());        // prevent NoSQL injection
  app.use(compression());

  // ── HTTP request logging ──────────────────────────────────────
  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('combined', {
      stream: { write: (msg) => logger.http(msg.trim()) },
      skip: (req) => req.url === '/api/v1/health',
    }));
  }

  // ── Global rate limiter ───────────────────────────────────────
  app.use('/api', globalLimiter);

  // ── Health check ──────────────────────────────────────────────
  app.get('/api/v1/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'Finance Tracker API',
      timestamp: new Date().toISOString(),
      uptime: Math.floor(process.uptime()),
    });
  });

  // ── API routes ────────────────────────────────────────────────
  const BASE = '/api/v1';
  app.use(`${BASE}/auth`, authRoutes);
  app.use(`${BASE}/users`, userRoutes);
  app.use(`${BASE}/transactions`, transactionRoutes);
  app.use(`${BASE}/budgets`, budgetRouter);
  app.use(`${BASE}/accounts`, accountRouter);
  app.use(`${BASE}/goals`, goalRouter);
  app.use(`${BASE}/recurring`, recurringRouter);
  app.use(`${BASE}/analytics`, analyticsRouter);

  // ── 404 handler ───────────────────────────────────────────────
  app.use((req, res) => {
    res.status(404).json({
      status: 'fail',
      message: `Route ${req.method} ${req.originalUrl} not found`,
    });
  });

  // ── Global error handler ──────────────────────────────────────
  app.use(errorHandler);

  return app;
};

export default createApp;
