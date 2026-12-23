const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const multer = require('multer');

const trekRoutes = require('./routes/trekRoutes');
const userRoutes = require('./routes/userRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const tripRoutes = require('./routes/tripRoutes');
const bookmarkRoutes = require('./routes/bookmarkRoutes');
const adminRoutes = require('./routes/adminRoutes');
const weatherRoutes = require('./routes/weatherRoutes');
const healthRoutes = require('./routes/healthRoutes');

function buildAllowedOrigins() {
  const origins = new Set([
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://127.0.0.1:4173',
  ]);
  if (process.env.FRONTEND_URL) {
    process.env.FRONTEND_URL.split(',').forEach((url) => {
      const trimmed = url.trim().replace(/\/$/, '');
      if (trimmed) origins.add(trimmed);
    });
  }
  return origins;
}

function createApp({ connection, enableRateLimit = process.env.NODE_ENV !== 'test' } = {}) {
  const app = express();
  const allowedOrigins = buildAllowedOrigins();

  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  if (connection) {
    app.use('/health', healthRoutes(connection));
  }

  if (enableRateLimit) {
    const authLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 60,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { error: 'Too many requests, please try again later.' },
    });
    app.use('/api/user/google', authLimiter);
    app.use('/api/user/login', authLimiter);
    app.use('/api/user/signup', authLimiter);
    app.use('/api/user/forgot-password', authLimiter);
    app.use('/api/user/reset-password', authLimiter);
  }

  app.use('/api/user', userRoutes);
  app.use('/api/reviews', reviewRoutes);
  app.use('/api/trips', tripRoutes);
  app.use('/api/bookmarks', bookmarkRoutes);
  app.use('/api/admin', adminRoutes);
  if (enableRateLimit) {
    app.use(['/api/weather', '/api/treks/:id/elevation'], rateLimit({ windowMs: 60000, max: 90 }));
  }
  app.use('/api/treks', trekRoutes);
  app.use('/api/weather', weatherRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  app.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ error: err.message });
    }
    if (err.message === 'Not allowed by CORS') {
      return res.status(403).json({ error: 'Origin not allowed' });
    }
    const status = err.status || 500;
    const message = status >= 500 ? 'Internal server error' : err.message;
    if (status >= 500) {
      console.error('Unhandled error:', err);
    }
    return res.status(status).json({ error: message });
  });

  return app;
}

module.exports = { createApp };
