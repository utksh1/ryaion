const crypto = require('crypto');
const { query } = require('../db/postgres');
const AppError = require('../lib/AppError');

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
    const payload = Buffer.from(JSON.stringify({
        sub: user.id,
        email: user.email,
        role: user.role,
        iat: now,
        exp,
    })).toString('base64url');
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
        if (!decoded?.sub || !decoded?.exp || Date.now() >= decoded.exp) return null;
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

async function authenticateToken(token) {
    const decoded = verifyToken(token);
    if (!decoded) throw new AppError('Unauthorized or expired session.', 401);

    const { rows } = await query('SELECT * FROM users WHERE id = $1 LIMIT 1', [decoded.sub]);
    if (rows.length === 0) throw new AppError('User account no longer exists.', 401);

    return {
        record: rows[0],
        user: toPublicUser(rows[0]),
    };
}

async function signUp(input = {}) {
    const email = String(input.email || '').trim().toLowerCase();
    const username = String(input.username || email.split('@')[0] || 'Trader').trim();
    const password = String(input.password || '');

    if (!EMAIL_REGEX.test(email)) throw new AppError('Please enter a valid email address.', 400);
    if (username.length < 2) throw new AppError('Username must be at least 2 characters.', 400);
    if (password.length < 6) throw new AppError('Password must be at least 6 characters.', 400);

    const existing = await query('SELECT id FROM users WHERE email = $1 LIMIT 1', [email]);
    if (existing.rows.length > 0) {
        throw new AppError('An account with this email already exists.', 409);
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

    return buildSessionResponse(rows[0]);
}

async function login(input = {}) {
    const email = String(input.email || '').trim().toLowerCase();
    const password = String(input.password || '');

    if (!EMAIL_REGEX.test(email) || !password) {
        throw new AppError('Valid email and password are required.', 400);
    }

    const { rows } = await query('SELECT * FROM users WHERE email = $1 LIMIT 1', [email]);
    if (rows.length === 0 || !verifyPassword(password, rows[0].salt, rows[0].password_hash)) {
        throw new AppError('Invalid email or password.', 401);
    }

    return buildSessionResponse(rows[0]);
}

async function demoLogin() {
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

    return buildSessionResponse(rows[0]);
}

async function updateProfile(userId, input = {}) {
    const username = String(input.username || '').trim();
    if (username.length < 2) {
        throw new AppError('Username must be at least 2 characters.', 400);
    }

    const { rows } = await query(
        `UPDATE users SET username = $1, updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [username, userId]
    );

    if (!rows[0]) throw new AppError('User account no longer exists.', 404);
    return { user: toPublicUser(rows[0]) };
}

async function changePassword(userId, input = {}) {
    const { rows } = await query('SELECT * FROM users WHERE id = $1 LIMIT 1', [userId]);
    const user = rows[0];
    if (!user) throw new AppError('User account no longer exists.', 404);
    if (user.role === 'demo') {
        throw new AppError('Demo account password cannot be changed.', 403);
    }

    const currentPassword = String(input.currentPassword || '');
    const newPassword = String(input.newPassword || '');
    if (newPassword.length < 6) {
        throw new AppError('New password must be at least 6 characters.', 400);
    }
    if (!verifyPassword(currentPassword, user.salt, user.password_hash)) {
        throw new AppError('Current password is incorrect.', 400);
    }

    const nextSalt = crypto.randomBytes(16).toString('hex');
    const nextHash = hashPassword(newPassword, nextSalt);
    await query(
        `UPDATE users SET password_hash = $1, salt = $2, updated_at = NOW()
         WHERE id = $3`,
        [nextHash, nextSalt, userId]
    );
    return { success: true };
}

module.exports = {
    authenticateToken,
    signUp,
    login,
    demoLogin,
    updateProfile,
    changePassword,
};
