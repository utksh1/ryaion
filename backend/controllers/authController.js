const crypto = require('crypto');
const { query } = require('../db/postgres');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const AUTH_SECRET =
    process.env.AUTH_SECRET ||
    crypto.createHash('sha256').update(process.env.DATABASE_URL || 'ryaion-dev-secret').digest('hex');

function hashPassword(password, salt) {
    return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password, salt, expectedHex) {
    const actual = Buffer.from(hashPassword(password, salt), 'hex');
    const expected = Buffer.from(expectedHex, 'hex');
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
}

function signToken(user) {
    const now = Date.now();
    const exp = now + TOKEN_TTL_MS;
    const payload = Buffer.from(
        JSON.stringify({
            sub: user.id,
            email: user.email,
            role: user.role,
            iat: now,
            exp,
        })
    ).toString('base64url');
    const sig = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
    return {
        token: `${payload}.${sig}`,
        expiresAt: new Date(exp).toISOString(),
        createdAt: new Date(now).toISOString(),
    };
}

function verifyToken(token) {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;

    const [payload, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return null;
    }

    try {
        const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        if (!decoded?.sub || !decoded?.exp || Date.now() >= decoded.exp) {
            return null;
        }
        return decoded;
    } catch {
        return null;
    }
}

function toPublicUser(row) {
    return {
        id: row.id,
        email: row.email,
        username: row.username,
        role: row.role,
        createdAt: new Date(row.created_at).toISOString(),
        updatedAt: new Date(row.updated_at).toISOString(),
    };
}

function buildSessionResponse(row) {
    const user = toPublicUser(row);
    const signed = signToken(user);
    return {
        user,
        session: {
            token: signed.token,
            userId: user.id,
            user,
            createdAt: signed.createdAt,
            expiresAt: signed.expiresAt,
        },
    };
}

async function requireAuth(req, res, next) {
    try {
        const header = req.headers.authorization || '';
        const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
        const decoded = verifyToken(token);
        if (!decoded) {
            return res.status(401).json({ error: 'Unauthorized or expired session.' });
        }

        const { rows } = await query('SELECT * FROM users WHERE id = $1 LIMIT 1', [decoded.sub]);
        if (rows.length === 0) {
            return res.status(401).json({ error: 'User account no longer exists.' });
        }

        req.userRecord = rows[0];
        req.user = toPublicUser(rows[0]);
        return next();
    } catch (err) {
        console.error('Auth middleware error:', err);
        return res.status(500).json({ error: 'Authentication verification failed.' });
    }
}

async function signUp(req, res) {
    try {
        const email = String(req.body?.email || '').trim().toLowerCase();
        const username = String(req.body?.username || email.split('@')[0] || 'Trader').trim();
        const password = String(req.body?.password || '');

        if (!EMAIL_REGEX.test(email)) {
            return res.status(400).json({ error: 'Please enter a valid email address.' });
        }
        if (username.length < 2) {
            return res.status(400).json({ error: 'Username must be at least 2 characters.' });
        }
        if (password.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters.' });
        }

        const existing = await query('SELECT id FROM users WHERE email = $1 LIMIT 1', [email]);
        if (existing.rows.length > 0) {
            return res.status(409).json({ error: 'An account with this email already exists.' });
        }

        const id = crypto.randomUUID();
        const salt = crypto.randomBytes(16).toString('hex');
        const passwordHash = hashPassword(password, salt);

        const { rows } = await query(
            `INSERT INTO users (id, email, username, role, password_hash, salt)
             VALUES ($1, $2, $3, 'trader', $4, $5)
             RETURNING *`,
            [id, email, username, passwordHash, salt]
        );

        return res.status(201).json(buildSessionResponse(rows[0]));
    } catch (err) {
        console.error('Sign up error:', err);
        return res.status(500).json({ error: 'Failed to create account.' });
    }
}

async function login(req, res) {
    try {
        const email = String(req.body?.email || '').trim().toLowerCase();
        const password = String(req.body?.password || '');

        if (!EMAIL_REGEX.test(email) || !password) {
            return res.status(400).json({ error: 'Valid email and password are required.' });
        }

        const { rows } = await query('SELECT * FROM users WHERE email = $1 LIMIT 1', [email]);
        if (rows.length === 0 || !verifyPassword(password, rows[0].salt, rows[0].password_hash)) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        return res.json(buildSessionResponse(rows[0]));
    } catch (err) {
        console.error('Login error:', err);
        return res.status(500).json({ error: 'Failed to sign in.' });
    }
}

async function demoLogin(_req, res) {
    try {
        const demoEmail = 'demo@ryaion.local';
        let { rows } = await query('SELECT * FROM users WHERE email = $1 LIMIT 1', [demoEmail]);

        if (rows.length === 0) {
            const salt = crypto.randomBytes(16).toString('hex');
            const passwordHash = hashPassword('demo-trader-local', salt);
            const inserted = await query(
                `INSERT INTO users (id, email, username, role, password_hash, salt)
                 VALUES ($1, $2, $3, 'demo', $4, $5)
                 ON CONFLICT (email) DO UPDATE SET updated_at = NOW()
                 RETURNING *`,
                ['demo-trader-001', demoEmail, 'AlphaTrader', passwordHash, salt]
            );
            rows = inserted.rows;
        }

        return res.json(buildSessionResponse(rows[0]));
    } catch (err) {
        console.error('Demo login error:', err);
        return res.status(500).json({ error: 'Failed to initialize demo session.' });
    }
}

function getMe(req, res) {
    return res.json({ user: req.user });
}

async function updateProfile(req, res) {
    try {
        const username = String(req.body?.username || '').trim();
        if (username.length < 2) {
            return res.status(400).json({ error: 'Username must be at least 2 characters.' });
        }

        const { rows } = await query(
            `UPDATE users SET username = $1, updated_at = NOW()
             WHERE id = $2
             RETURNING *`,
            [username, req.user.id]
        );

        return res.json({ user: toPublicUser(rows[0]) });
    } catch (err) {
        console.error('Profile update error:', err);
        return res.status(500).json({ error: 'Failed to update profile.' });
    }
}

async function changePassword(req, res) {
    try {
        if (req.user.role === 'demo') {
            return res.status(403).json({ error: 'Demo account password cannot be changed.' });
        }

        const currentPassword = String(req.body?.currentPassword || '');
        const newPassword = String(req.body?.newPassword || '');

        if (newPassword.length < 6) {
            return res.status(400).json({ error: 'New password must be at least 6 characters.' });
        }

        if (!verifyPassword(currentPassword, req.userRecord.salt, req.userRecord.password_hash)) {
            return res.status(400).json({ error: 'Current password is incorrect.' });
        }

        const nextSalt = crypto.randomBytes(16).toString('hex');
        const nextHash = hashPassword(newPassword, nextSalt);

        await query(
            `UPDATE users SET password_hash = $1, salt = $2, updated_at = NOW()
             WHERE id = $3`,
            [nextHash, nextSalt, req.user.id]
        );

        return res.json({ success: true });
    } catch (err) {
        console.error('Password change error:', err);
        return res.status(500).json({ error: 'Failed to change password.' });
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
