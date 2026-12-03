const express = require('express');
const authController = require('../controllers/authController');

const router = express.Router();

router.post('/signup', authController.signUp);
router.post('/login', authController.login);
router.post('/demo', authController.demoLogin);
router.get('/me', authController.requireAuth, authController.getMe);
router.patch('/profile', authController.requireAuth, authController.updateProfile);
router.post('/password', authController.requireAuth, authController.changePassword);

module.exports = router;
