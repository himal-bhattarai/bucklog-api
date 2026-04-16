import jwt from 'jsonwebtoken';
import logger from '../utils/logger.js';

export const initSocket = (io) => {
  // ── Auth middleware for socket connections ──────────────────
  io.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.split(' ')[1];

    if (!token) {
      return next(new Error('Authentication required'));
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.id;
      return next();
    } catch (_) {
      return next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.userId;
    logger.info(`Socket connected → user:${userId} [${socket.id}]`);

    // Join personal room
    socket.join(`user:${userId}`);

    // ── Dashboard subscription ─────────────────────────────────
    socket.on('dashboard:subscribe', () => {
      socket.join(`dashboard:${userId}`);
      socket.emit('dashboard:subscribed', { message: 'Subscribed to dashboard updates' });
    });

    socket.on('dashboard:unsubscribe', () => {
      socket.leave(`dashboard:${userId}`);
    });

    // ── Analytics subscription ─────────────────────────────────
    socket.on('analytics:subscribe', (params) => {
      socket.join(`analytics:${userId}`);
      socket.emit('analytics:subscribed', { params });
    });

    // ── Manual budget check request ────────────────────────────
    socket.on('budget:check', async () => {
      try {
        const { checkBudgetAlerts } = await import('./budgetAlertService.js');
        await checkBudgetAlerts(io);
        socket.emit('budget:checked', { message: 'Budget check complete' });
      } catch (e) {
        socket.emit('error', { message: 'Budget check failed' });
      }
    });

    socket.on('disconnect', (reason) => {
      logger.info(`Socket disconnected → user:${userId} [${reason}]`);
    });

    socket.on('error', (err) => {
      logger.error(`Socket error → user:${userId}: ${err.message}`);
    });
  });

  logger.info('Socket.IO initialized ✓');
};

// ── Emit helpers (call from controllers) ──────────────────────
export const emitToUser = (io, userId, event, data) => {
  io.to(`user:${userId}`).emit(event, data);
};

export const emitDashboardUpdate = (io, userId, data) => {
  io.to(`user:${userId}`).emit('dashboard:update', data);
};

export const emitTransactionUpdate = (io, userId, action, transaction) => {
  io.to(`user:${userId}`).emit('transaction:update', { action, transaction });
};
