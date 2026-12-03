const express = require('express');
const cors = require('cors');
const routes = require('./routes');

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

const isDevelopment = process.env.NODE_ENV === 'development';
const localOriginPattern = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/;

function createApp() {
    const app = express();
    const trustProxy = process.env.TRUST_PROXY;

    if (trustProxy && trustProxy !== '0') {
        const proxyHops = trustProxy === 'true' ? 1 : Number(trustProxy);
        if (!Number.isInteger(proxyHops) || proxyHops < 0) {
            throw new Error('TRUST_PROXY must be a non-negative integer or "true".');
        }
        app.set('trust proxy', proxyHops);
    }

    app.use(
        cors({
            origin(origin, callback) {
                if (!origin) return callback(null, true);

                if (
                    allowedOrigins.includes(origin) ||
                    (isDevelopment && localOriginPattern.test(origin))
                ) {
                    return callback(null, true);
                }

                const error = new Error('Origin not allowed by CORS');
                error.status = 403;
                return callback(error);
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
