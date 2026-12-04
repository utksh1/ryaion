const express = require('express');
const marketController = require('../controllers/marketController');

const router = express.Router();

router.get('/snapshot', marketController.getSnapshot);
router.post('/sync', marketController.triggerSync);

module.exports = router;
