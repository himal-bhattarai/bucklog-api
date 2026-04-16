import 'dotenv/config';
import { createServer } from 'http';
import { Server } from 'socket.io';
import createApp from './app.js';
import connectDB from './config/database.js';
import { initSocket } from './socket/socketHandler.js';
import { startCronJobs } from './services/budgetAlertService.js';
import { setIo } from './controllers/transactionController.js';
import logger from './utils/logger.js';

const PORT = process.env.PORT || 5000;

const bootstrap = async () => {
  // ── Connect to MongoDB ────────────────────────────────────────
  await connectDB();

  // ── Create Express app ────────────────────────────────────────
  const app = createApp();
  const httpServer = createServer(app);

  // ── Socket.IO ─────────────────────────────────────────────────
  const io = new Server(httpServer, {
    cors: {
      origin: (process.env.CLIENT_URL || 'http://localhost:3000').split(','),
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  initSocket(io);
  setIo(io);            // inject io into transaction controller for live updates

  // ── Cron jobs ─────────────────────────────────────────────────
  startCronJobs(io);

  // ── Start HTTP server ─────────────────────────────────────────
  httpServer.listen(PORT, () => {
    logger.info(`🚀 Finance Tracker API running on port ${PORT} [${process.env.NODE_ENV}]`);
    logger.info(`📡 Socket.IO ready`);
    logger.info(`🔗 Health: http://localhost:${PORT}/api/v1/health`);
  });

  // ── Graceful shutdown ─────────────────────────────────────────
  const shutdown = async (signal) => {
    logger.info(`${signal} received – shutting down gracefully`);
    httpServer.close(async () => {
      const mongoose = (await import('mongoose')).default;
      await mongoose.connection.close();
      logger.info('MongoDB connection closed');
      process.exit(0);
    });

    setTimeout(() => {
      logger.error('Forced shutdown after 10s');
      process.exit(1);
    }, 10_000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  // Unhandled rejections / exceptions
  process.on('unhandledRejection', (err) => {
    logger.error(`Unhandled Rejection: ${err.message}`, { stack: err.stack });
  });
  process.on('uncaughtException', (err) => {
    logger.error(`Uncaught Exception: ${err.message}`, { stack: err.stack });
    process.exit(1);
  });
};

bootstrap();
