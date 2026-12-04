const express = require('express');
const authController = require('../controllers/authController');
const portfolioController = require('../controllers/portfolioController');

const router = express.Router();

router.use(authController.requireAuth);
router.get('/', portfolioController.getPortfolio);
router.post('/trade', portfolioController.executeTrade);
router.post('/reset', portfolioController.resetPortfolio);

module.exports = router;
