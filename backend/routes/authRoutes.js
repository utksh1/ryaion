const express = require('express');
const authController = require('../controllers/authController');
const { rateLimit } = require('express-rate-limit');

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please try again later.' },
});

const refreshLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many session refresh attempts. Please try again later.' },
});

const router = express.Router();

router.post('/signup', authLimiter, authController.signUp);
router.post('/login', authLimiter, authController.login);
router.post('/demo', authLimiter, authController.demoLogin);
router.post('/refresh', refreshLimiter, authController.refresh);
router.post('/logout', authController.logout);
router.get('/me', authController.requireAuth, authController.getMe);
router.get('/sessions', authController.requireAuth, authController.requireSessionManagement, authController.getSessions);
router.delete('/sessions/:sessionId', authController.requireAuth, authController.requireSessionManagement, authController.revokeSession);
router.post('/sessions/revoke-others', authController.requireAuth, authController.requireSessionManagement, authController.revokeOtherSessions);
router.patch('/profile', authController.requireAuth, authController.updateProfile);
router.post('/password', authController.requireAuth, authController.changePassword);

module.exports = router;
