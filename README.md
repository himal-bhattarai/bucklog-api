# 💰 Finance Tracker — Backend API

A production-grade REST API + real-time WebSocket backend for a Personal Finance Tracker, built with **Node.js · Express · MongoDB · Socket.IO** using **ES Modules (ESM)**.

---

## 🗂 Project Structure

```
src/
├── config/
│   └── database.js          # Mongoose connection
├── controllers/
│   ├── authController.js
│   ├── userController.js
│   ├── transactionController.js
│   ├── budgetController.js
│   ├── accountController.js
│   ├── goalController.js
│   ├── recurringController.js
│   └── analyticsController.js
├── middleware/
│   ├── auth.js              # JWT protect + role guard
│   ├── validate.js          # express-validator runner
│   ├── errorHandler.js      # global error handler
│   └── rateLimiter.js       # rate limiting
├── models/
│   ├── User.js
│   ├── Transaction.js
│   ├── Budget.js
│   ├── Account.js
│   ├── Goal.js
│   └── RecurringTransaction.js
├── routes/
│   ├── authRoutes.js
│   ├── userRoutes.js
│   ├── transactionRoutes.js
│   └── index.js             # budget/account/goal/recurring/analytics
├── services/
│   ├── authService.js       # auth business logic
│   ├── analyticsService.js  # MongoDB aggregation pipelines
│   └── budgetAlertService.js# cron + budget alerts
├── socket/
│   └── socketHandler.js     # Socket.IO rooms & events
├── utils/
│   ├── AppError.js
│   ├── apiResponse.js       # sendSuccess / sendError
│   ├── email.js             # Nodemailer + templates
│   └── logger.js            # Winston
├── app.js                   # Express factory
└── server.js                # Entry point
```

---

## 🚀 Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Copy and fill environment variables
cp .env.example .env

# 3. Start development server
npm run dev

# 4. Start production server
npm start
```

---

## 🔑 Environment Variables

| Variable | Description | Default |
|---|---|---|
| `PORT` | Server port | `5000` |
| `NODE_ENV` | Environment | `development` |
| `MONGO_URI` | MongoDB connection string | — |
| `JWT_SECRET` | Access token secret (min 64 chars) | — |
| `JWT_EXPIRES_IN` | Access token lifetime | `7d` |
| `JWT_REFRESH_SECRET` | Refresh token secret | — |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token lifetime | `30d` |
| `CLIENT_URL` | Allowed CORS origin(s) (comma-sep) | `http://localhost:3000` |
| `EMAIL_HOST` | SMTP host | — |
| `EMAIL_PORT` | SMTP port | `587` |
| `EMAIL_USER` | SMTP user | — |
| `EMAIL_PASS` | SMTP password / app password | — |
| `BCRYPT_SALT_ROUNDS` | bcrypt rounds | `12` |

---

## 📡 API Reference

All endpoints are prefixed with `/api/v1`.

### Auth — `/auth`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/register` | No | Register new user |
| POST | `/login` | No | Login & get tokens |
| POST | `/logout` | Yes | Logout & revoke refresh token |
| POST | `/refresh-token` | No | Exchange refresh → access token |
| GET | `/verify-email/:token` | No | Verify email address |
| POST | `/forgot-password` | No | Send password reset email |
| PATCH | `/reset-password/:token` | No | Reset password |
| PATCH | `/change-password` | Yes | Change password (invalidates all sessions) |
| GET | `/me` | Yes | Get current user |

### Users — `/users`

| Method | Path | Description |
|---|---|---|
| GET | `/profile` | Get profile |
| PATCH | `/profile` | Update profile (name, currency, timezone…) |
| DELETE | `/account` | Deactivate account |
| GET | `/sessions` | List active sessions |
| DELETE | `/sessions` | Revoke all sessions |
| DELETE | `/sessions/:id` | Revoke a specific session |

### Transactions — `/transactions`

| Method | Path | Description |
|---|---|---|
| GET | `/` | List transactions (paginated, filtered, sorted) |
| POST | `/` | Create transaction (updates account balance atomically) |
| GET | `/categories` | All income/expense categories |
| GET | `/tags` | All user tags |
| GET | `/:id` | Get single transaction |
| PATCH | `/:id` | Update transaction |
| DELETE | `/:id` | Delete transaction |
| DELETE | `/bulk` | Bulk delete by ids array |

**Query params for GET /transactions:**
`page`, `limit`, `sortBy`, `order`, `type`, `category`, `account`, `status`, `tags`, `search`, `startDate`, `endDate`, `minAmount`, `maxAmount`

### Budgets — `/budgets`

| Method | Path | Description |
|---|---|---|
| GET | `/` | List budgets |
| GET | `/vs-actual` | Current month budget vs actual spend |
| GET | `/:id` | Single budget |
| POST | `/` | Create budget |
| PATCH | `/:id` | Update budget |
| DELETE | `/:id` | Delete budget |

### Accounts — `/accounts`

| Method | Path | Description |
|---|---|---|
| GET | `/` | All accounts + total balance |
| GET | `/:id` | Single account |
| GET | `/:id/transactions` | Account's transactions |
| POST | `/` | Create account |
| PATCH | `/:id` | Update account |
| PATCH | `/:id/deactivate` | Soft-delete account |
| DELETE | `/:id` | Hard delete (only if no transactions) |

### Goals — `/goals`

| Method | Path | Description |
|---|---|---|
| GET | `/` | List goals |
| GET | `/:id` | Single goal |
| POST | `/` | Create goal |
| PATCH | `/:id` | Update goal |
| POST | `/:id/contribute` | Add contribution |
| DELETE | `/:id` | Delete goal |

### Recurring Transactions — `/recurring`

| Method | Path | Description |
|---|---|---|
| GET | `/` | All recurring transactions |
| GET | `/upcoming` | Due in next N days |
| GET | `/:id` | Single item |
| POST | `/` | Create |
| PATCH | `/:id` | Update |
| DELETE | `/:id` | Delete |

### Analytics — `/analytics`

| Method | Path | Description |
|---|---|---|
| GET | `/dashboard` | Summary: income, expenses, net, trends, accounts |
| GET | `/monthly?months=6` | Month-by-month income/expense grid |
| GET | `/categories?type=expense&startDate=&endDate=` | Category breakdown with % |
| GET | `/trends?startDate=&endDate=` | Daily spending curve |
| GET | `/budget-vs-actual` | Budget health this month |
| GET | `/net-worth?months=12` | Net worth over time |
| GET | `/top-merchants?limit=10` | Top spending descriptions |
| GET | `/year-to-date` | YTD income, expense, savings rate |

---

## 🔌 Real-Time Events (Socket.IO)

### Client → Server

| Event | Payload | Description |
|---|---|---|
| `dashboard:subscribe` | — | Subscribe to live dashboard updates |
| `dashboard:unsubscribe` | — | Unsubscribe |
| `analytics:subscribe` | `{ params }` | Subscribe to analytics stream |
| `budget:check` | — | Trigger manual budget check |

### Server → Client

| Event | Payload | Description |
|---|---|---|
| `transaction:update` | `{ action, transaction }` | Created / updated / deleted |
| `transaction:recurring` | `{ transaction, recurringName }` | Auto-created recurring tx |
| `budget:alert` | `{ budgetId, category, spent, limit, percentage }` | Budget threshold breached |
| `dashboard:update` | dashboard object | Dashboard refresh |
| `dashboard:subscribed` | — | Subscription confirmed |

**Authentication:** Pass JWT in socket handshake:
```js
const socket = io('http://localhost:5000', {
  auth: { token: '<accessToken>' }
});
```

---

## 🛡 Security Features

- **Helmet** – secure HTTP headers
- **CORS** – configurable allowed origins
- **Rate limiting** – global (100/15min), auth (10/15min), analytics (30/min)
- **MongoDB sanitisation** – NoSQL injection prevention
- **bcrypt** – password hashing (configurable rounds)
- **JWT** – short-lived access tokens + long-lived refresh tokens (stored hashed)
- **Account lockout** – 5 failed attempts → 30-minute lock
- **Token rotation** – refresh tokens invalidated on password change
- **Session management** – multi-device, per-session revocation
- **Input validation** – express-validator on all mutation endpoints

---

## ⚙️ Cron Jobs

| Schedule | Job |
|---|---|
| Every hour | Check budget alert thresholds, email + Socket.IO emit |
| Daily 00:05 | Auto-create due recurring transactions |
| 1st of month 00:01 | Reset monthly budget alert flags |

---

## 📦 Key Dependencies

| Package | Purpose |
|---|---|
| `express` | HTTP framework |
| `mongoose` | MongoDB ODM |
| `socket.io` | Real-time WebSocket |
| `jsonwebtoken` | JWT access + refresh tokens |
| `bcryptjs` | Password hashing |
| `express-validator` | Input validation |
| `express-rate-limit` | Rate limiting |
| `helmet` | Security headers |
| `express-mongo-sanitize` | NoSQL injection prevention |
| `node-cron` | Scheduled jobs |
| `nodemailer` | Transactional email |
| `winston` | Structured logging |
| `date-fns` | Date utilities |
| `compression` | gzip responses |
