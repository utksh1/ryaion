require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { initSchema, query } = require('./db/postgres');
const authController = require('./controllers/authController');
const portfolioController = require('./controllers/portfolioController');
const marketController = require('./controllers/marketController');

const PORT = Number(process.env.PORT) || 4000;
const SYNC_INTERVAL_MS = 5 * 60 * 1000;

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

const app = express();

app.use(
    cors({
        origin(origin, callback) {
            if (!origin) return callback(null, true);
            if (allowedOrigins.length === 0) return callback(null, true);
            if (
                allowedOrigins.includes(origin) ||
                origin.endsWith('.vercel.app') ||
                origin.startsWith('http://localhost:') ||
                origin.startsWith('http://127.0.0.1:')
            ) {
                return callback(null, true);
            }
            return callback(new Error('Origin not allowed by CORS'));
        },
        credentials: true,
    })
);

app.use(express.json());

app.get('/health', async (_req, res) => {
    try {
        await query('SELECT 1');
        res.json({ ok: true, database: 'connected', timestamp: new Date().toISOString() });
    } catch (err) {
        res.status(500).json({ ok: false, error: err.message });
    }
});

// Auth Controller Routes
app.post('/api/auth/signup', authController.signUp);
app.post('/api/auth/login', authController.login);
app.post('/api/auth/demo', authController.demoLogin);
app.get('/api/auth/me', authController.requireAuth, authController.getMe);
app.patch('/api/auth/profile', authController.requireAuth, authController.updateProfile);
app.post('/api/auth/password', authController.requireAuth, authController.changePassword);

// Portfolio Controller Routes
app.get('/api/portfolio', authController.requireAuth, portfolioController.getPortfolio);
app.post('/api/portfolio/trade', authController.requireAuth, portfolioController.executeTrade);
app.post('/api/portfolio/reset', authController.requireAuth, portfolioController.resetPortfolio);

// Market Data Controller Routes
app.get('/api/market/snapshot', marketController.getSnapshot);
app.post('/api/market/sync', marketController.triggerSync);

async function start() {
    const dbReady = await initSchema();
    if (dbReady) {
        marketController
            .syncMarketToPostgres({ allowBaselineFallback: true })
            .catch((err) => console.error('Initial market seed failed:', err));

        setInterval(() => {
            marketController
                .syncMarketToPostgres({ allowBaselineFallback: false })
                .catch((err) => console.error('Periodic market sync failed:', err));
        }, SYNC_INTERVAL_MS);
    }

    app.listen(PORT, '0.0.0.0', () => {
        console.info(`Ryaion API server listening on port ${PORT}`);
    });
}

start().catch((err) => {
    console.error('Fatal server startup error:', err);
    process.exit(1);
});
