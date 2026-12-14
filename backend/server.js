const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { connectDB } = require('./config/db');
const { initSocket } = require('./config/socket');
const { seedIfEmpty, ensureSeedAssets } = require('./config/seed');
const { isSmtpConfigured } = require('./config/mailer');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { noStore, publicCache, privateRevalidate } = require('./middleware/cacheHeaders');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const postRoutes = require('./routes/postRoutes');
const storyRoutes = require('./routes/storyRoutes');
const messageRoutes = require('./routes/messageRoutes');
const notificationRoutes = require('./routes/notificationRoutes');

const app = express();
const server = http.createServer(app);
app.set('etag', false);

const clientOrigin = process.env.CLIENT_URL || 'http://localhost:5173';
const allowedOrigins = [
  ...clientOrigin.split(',').map((o) => o.trim()).filter(Boolean),
  ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
  ...(process.env.VERCEL_BRANCH_URL ? [`https://${process.env.VERCEL_BRANCH_URL}`] : []),
  ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
    : []),
];

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;
  if (
    process.env.NODE_ENV !== 'production' &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
  ) {
    return true;
  }
  return false;
}

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: (origin, cb) => {
      if (isOriginAllowed(origin)) {
        return cb(null, true);
      }
      return cb(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
});

let readyPromise = null;
async function ensureReady() {
  if (readyPromise) return readyPromise;
  readyPromise = (async () => {
    await connectDB();
    if (process.env.SEED_ON_BOOT !== 'false') {
      await seedIfEmpty();
    }
  })().catch((err) => {
    readyPromise = null;
    throw err;
  });
  return readyPromise;
}

ensureSeedAssets();
if (process.env.VERCEL !== '1') {
  app.use(
    '/uploads',
    express.static(path.join(__dirname, 'uploads'), {
      maxAge: '7d',
      immutable: true,
      etag: false,
      lastModified: false,
    })
  );
  app.use(
    '/seed-assets',
    express.static(path.join(__dirname, 'seed-assets'), {
      maxAge: '30d',
      immutable: true,
      etag: false,
      lastModified: false,
    })
  );
}

app.get('/api/health', publicCache(10, 30), (_req, res) => {
  res.json({ status: 'ok', service: 'SocialConnect API', timestamp: new Date().toISOString() });
});

app.use('/api', async (req, _res, next) => {
  if (req.path === '/health') return next();
  try {
    await ensureReady();
    next();
  } catch (err) {
    next(err);
  }
});

app.use('/api/auth', noStore, authLimiter, authRoutes);
app.use('/api/users', privateRevalidate, userRoutes);
app.use('/api/posts', privateRevalidate, postRoutes);
app.use('/api/stories', privateRevalidate, storyRoutes);
app.use('/api/messages', noStore, messageRoutes);
app.use('/api/notifications', noStore, notificationRoutes);

const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');
if (
  (process.env.NODE_ENV === 'production' || process.env.SERVE_STATIC === 'true') &&
  require('fs').existsSync(frontendDist)
) {
  app.use(
    '/assets',
    express.static(path.join(frontendDist, 'assets'), {
      maxAge: '365d',
      immutable: true,
      etag: false,
      lastModified: false,
    })
  );
  app.use(
    express.static(frontendDist, {
      etag: false,
      lastModified: false,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    })
  );
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/') || req.path.startsWith('/seed-assets/')) {
      return next();
    }
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    return res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

app.use(notFound);
app.use(errorHandler);

if (process.env.VERCEL !== '1') {
  initSocket(server, isOriginAllowed);
}

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  await ensureReady();
  server.listen(PORT, () => {
    console.log(`SocialConnect server listening on http://localhost:${PORT}`);
    console.log(
      isSmtpConfigured()
        ? `Password reset mailer: SMTP (${process.env.SMTP_USER} via ${process.env.SMTP_HOST})`
        : 'Password reset mailer: Ethereal dev preview mode (set SMTP_PASS in backend/.env for real Gmail delivery)'
    );
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { app, server, start, ensureReady };
