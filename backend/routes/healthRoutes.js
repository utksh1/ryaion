const express = require('express');
const { query } = require('../db/postgres');

const router = express.Router();

router.get('/', async (_req, res) => {
    try {
        await query('SELECT 1');
        return res.json({
            ok: true,
            database: 'connected',
            timestamp: new Date().toISOString(),
        });
    } catch (err) {
        console.error('Health check failed:', err);
        return res.status(500).json({
            ok: false,
            error: 'Database connection failed.',
        });
    }
});

module.exports = router;
