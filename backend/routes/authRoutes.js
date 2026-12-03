const express = require('express');
const authController = require('../controllers/authController');

const router = express.Router();

router.post('/signup', authController.signUp);
router.post('/login', authController.login);
router.post('/demo', authController.demoLogin);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);
router.get('/me', authController.requireAuth, authController.getMe);
router.get('/sessions', authController.requireAuth, authController.getSessions);
router.delete('/sessions/:sessionId', authController.requireAuth, authController.revokeSession);
router.post('/sessions/revoke-others', authController.requireAuth, authController.revokeOtherSessions);
router.patch('/profile', authController.requireAuth, authController.updateProfile);
router.post('/password', authController.requireAuth, authController.changePassword);

module.exports = router;
