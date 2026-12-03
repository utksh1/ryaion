const express = require('express');
const cors = require('cors');
const routes = require('./routes');

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

function createApp() {
    const app = express();
    const trustProxy = process.env.TRUST_PROXY;
    if (trustProxy) {
        app.set('trust proxy', trustProxy === 'true' ? 1 : Number(trustProxy));
    }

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
    app.use(routes);

    app.use((req, res) => {
        res.status(404).json({ error: 'Route not found.' });
    });

    app.use((err, _req, res, _next) => {
        console.error('Unhandled request error:', err);
        if (res.headersSent) return;
        res.status(err.status || 500).json({
            error: err.status && err.status < 500 ? err.message : 'Internal server error.',
        });
    });

    return app;
}

module.exports = { createApp };
