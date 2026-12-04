
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';
import rateLimit from 'express-rate-limit';

import authRoutes from './routes/auth.js';
import itemRoutes from './routes/items.js';
import requestRoutes from './routes/requests.js';
import dashboardRoutes from './routes/dashboard.js';
import notificationRoutes from './routes/notifications.js';

import { notFound, errorHandler } from './middleware/errors.js';
import favoriteRoutes from './routes/favorites.js';
import reviewRoutes from './routes/reviews.js';
import reportRoutes from './routes/reports.js';
import savedSearchesRouter from "./routes/savedSearches.js";
import adminRoutes from './routes/admin.js';
import adminUsersRoutes from './routes/adminUsers.js';
import adminReportsRoutes from './routes/adminReports.js';
import adminItemsRoutes from './routes/adminItems.js';

const app = express();
const here = path.dirname(fileURLToPath(import.meta.url));


if (
  !process.env.DATABASE_URL ||
  !process.env.JWT_SECRET ||
  process.env.JWT_SECRET.length < 32
) {
  console.error(
    'Configure DATABASE_URL and a JWT_SECRET of at least 32 characters in server/.env.'
  );
  process.exit(1);
}

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);


const allowedOrigins = [
  'http://localhost:5173',
  'https://reuse-campus.github.io',
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error('Not allowed by CORS'));
    }
  })
);


app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

// Authentication rate limiter
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === 'production' ? 30 : 100,
  standardHeaders: true,
  legacyHeaders: false
});

// API routes
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use("/api/saved-searches", savedSearchesRouter);
app.use('/api/reviews', reviewRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/admin/users', adminUsersRoutes);
app.use('/api/admin/reports', adminReportsRoutes);
app.use('/api/admin/items', adminItemsRoutes);

// Static uploaded images
app.use('/uploads', express.static(path.resolve(here, '../uploads')));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'ReUse Campus API'
  });
});

// Error handling
app.use(notFound);
app.use(errorHandler);

const port = Number(process.env.PORT) || 4000;

app.listen(port, () => {
  console.log(`ReUse Campus API running at http://localhost:${port}`);
});
