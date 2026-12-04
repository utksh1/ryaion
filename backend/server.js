require('dotenv').config();

const { createApp } = require('./app');
const { initSchema } = require('./db/postgres');
const marketController = require('./controllers/marketController');

const PORT = Number(process.env.PORT) || 4000;
const SYNC_INTERVAL_MS = 5 * 60 * 1000;
const app = createApp();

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
