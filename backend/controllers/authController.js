const authService = require('../services/authService');

function getRequestMetadata(req) {
    return {
        userAgent: req.get('user-agent') || '',
        ipAddress: req.ip || '',
    };
}

function getBearerToken(req) {
    const header = req.headers.authorization || '';
    return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
}

function requireSessionManagement(req, res, next) {
    if (req.user?.role === 'demo') {
        return res.status(403).json({
            error: 'Device session management is unavailable for the shared demo account.',
        });
    }

    return next();
}

async function requireAuth(req, res, next) {
    try {
        const result = await authService.authenticateToken(getBearerToken(req));
        req.userRecord = result.record;
        req.user = result.user;
        req.sessionId = result.sessionId;
        return next();
    } catch (err) {
        return next(err);
    }
}

async function signUp(req, res, next) {
    try {
        return res.status(201).json(await authService.signUp(req.body, getRequestMetadata(req)));
    } catch (err) {
        return next(err);
    }
}

async function login(req, res, next) {
    try {
        return res.json(await authService.login(req.body, getRequestMetadata(req)));
    } catch (err) {
        return next(err);
    }
}

async function demoLogin(req, res, next) {
    try {
        return res.json(await authService.demoLogin(getRequestMetadata(req)));
    } catch (err) {
        return next(err);
    }
}

async function refresh(req, res, next) {
    try {
        return res.json(await authService.refreshSession(getBearerToken(req)));
    } catch (err) {
        return next(err);
    }
}

async function logout(req, res, next) {
    try {
        return res.json(await authService.revokeSession(getBearerToken(req)));
    } catch (err) {
        return next(err);
    }
}

function getMe(req, res) {
    return res.json({ user: req.user });
}

async function getSessions(req, res, next) {
    try {
        return res.json(await authService.listSessions(req.user.id, req.sessionId));
    } catch (err) {
        return next(err);
    }
}

async function revokeSession(req, res, next) {
    try {
        return res.json(await authService.revokeSessionById(req.user.id, req.params.sessionId));
    } catch (err) {
        return next(err);
    }
}

async function revokeOtherSessions(req, res, next) {
    try {
        return res.json(await authService.revokeOtherSessions(req.user.id, req.sessionId));
    } catch (err) {
        return next(err);
    }
}

async function updateProfile(req, res, next) {
    try {
        return res.json(await authService.updateProfile(req.user.id, req.body));
    } catch (err) {
        return next(err);
    }
}

async function changePassword(req, res, next) {
    try {
        return res.json(await authService.changePassword(req.user.id, req.body, req.sessionId));
    } catch (err) {
        return next(err);
    }
}

module.exports = {
    requireAuth,
    requireSessionManagement,
    signUp,
    login,
    demoLogin,
    refresh,
    logout,
    getMe,
    getSessions,
    revokeSession,
    revokeOtherSessions,
    updateProfile,
    changePassword,
};
