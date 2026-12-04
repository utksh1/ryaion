const authService = require('../services/authService');

async function requireAuth(req, res, next) {
    try {
        const header = req.headers.authorization || '';
        const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
        const result = await authService.authenticateToken(token);
        req.userRecord = result.record;
        req.user = result.user;
        return next();
    } catch (err) {
        return next(err);
    }
}

async function signUp(req, res, next) {
    try {
        const result = await authService.signUp(req.body);
        return res.status(201).json(result);
    } catch (err) {
        return next(err);
    }
}

async function login(req, res, next) {
    try {
        const result = await authService.login(req.body);
        return res.json(result);
    } catch (err) {
        return next(err);
    }
}

async function demoLogin(_req, res, next) {
    try {
        const result = await authService.demoLogin();
        return res.json(result);
    } catch (err) {
        return next(err);
    }
}

function getMe(req, res) {
    return res.json({ user: req.user });
}

async function updateProfile(req, res, next) {
    try {
        const result = await authService.updateProfile(req.user.id, req.body);
        return res.json(result);
    } catch (err) {
        return next(err);
    }
}

async function changePassword(req, res, next) {
    try {
        const result = await authService.changePassword(req.user.id, req.body);
        return res.json(result);
    } catch (err) {
        return next(err);
    }
}

module.exports = {
    requireAuth,
    signUp,
    login,
    demoLogin,
    getMe,
    updateProfile,
    changePassword,
};
