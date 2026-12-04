const express = require('express');
const authRoutes = require('./authRoutes');
const portfolioRoutes = require('./portfolioRoutes');
const marketRoutes = require('./marketRoutes');
const healthRoutes = require('./healthRoutes');

const router = express.Router();

router.use('/health', healthRoutes);
router.use('/api/auth', authRoutes);
router.use('/api/portfolio', portfolioRoutes);
router.use('/api/market', marketRoutes);

module.exports = router;
