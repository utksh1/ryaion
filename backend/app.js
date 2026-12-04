const express = require('express');
const cors = require('cors');
const routes = require('./routes');

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

const isDevelopment = process.env.NODE_ENV === 'development';
const localOriginPattern = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/;

function handleRequestError(err, req, res, isParserError = false) {
    if (isParserError) {
        const { type, status } = err;
        const requestId = req.id;
        console.error('Unhandled request error:', {
            type,
            status,
            ...(requestId === undefined ? {} : { requestId }),
        });
    } else {
        console.error('Unhandled request error:', err);
    }
    if (res.headersSent) return;
    res.status(err.status || 500).json({
        error: err.status && err.status < 500 ? err.message : 'Internal server error.',
    });
}

function createApp() {
    const app = express();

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

    const parseJson = express.json();
    app.use((req, res, next) => {
        parseJson(req, res, (err) => {
            if (err) return handleRequestError(err, req, res, true);
            next();
        });
    });
    app.use(routes);

    app.use((req, res) => {
        res.status(404).json({ error: 'Route not found.' });
    });

    app.use((err, req, res, _next) => {
        handleRequestError(err, req, res);
    });

    return app;
}

module.exports = { createApp };
