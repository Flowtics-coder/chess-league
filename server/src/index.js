require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { connectDB } = require('./config/db');

const adminRoutes = require('./routes/admin');
const playerRoutes = require('./routes/players');
const tournamentRoutes = require('./routes/tournaments');
const matchRoutes = require('./routes/matches');
const chessComRoutes = require('./routes/chesscom');
const championRoutes = require('./routes/champions');
const bulletinRoutes = require('./routes/bulletin');

const app = express();

const configuredOrigins = String(process.env.CLIENT_URL || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOrigins = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...configuredOrigins,
]);

const VERCEL_ORIGIN_REGEX = /^https:\/\/[a-z0-9-]+\.vercel\.app$/i;

const corsOptions = {
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    const normalized = origin.replace(/\/+$/, '');
    if (allowedOrigins.has(normalized) || VERCEL_ORIGIN_REGEX.test(normalized)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS policy blocked origin: ${origin}`));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-admin-pin'],
  credentials: true,
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json({ limit: '5mb' }));

app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'chess-league-api', health: '/api/health' });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'chess-league-api', timestamp: new Date().toISOString() });
});

app.use('/api/admin', adminRoutes);
app.use('/api/players', playerRoutes);
app.use('/api/tournaments', tournamentRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/chesscom', chessComRoutes);
app.use('/api/champions', championRoutes);
app.use('/api/bulletin', bulletinRoutes);

// Global error handler
app.use((err, req, res, next) => {
  console.error('[API Error]', err);
  const status = err.status || 500;
  res.status(status).json({
    error: err.message || 'Internal Server Error',
  });
});

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    await connectDB();
    console.log('[DB] Connected to MongoDB');
    app.listen(PORT, () => {
      console.log(`[Server] Chess League API running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('[Startup Error]', err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  start();
}

module.exports = app;
