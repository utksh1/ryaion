const crypto = require('crypto');
const { query, withTransaction } = require('../db/postgres');
const AppError = require('../lib/AppError');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SESSION_TTL_DAYS = 30;

function hashPassword(password, salt) {
    return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password, salt, expectedHex) {
    const actual = Buffer.from(hashPassword(password, salt), 'hex');
    const expected = Buffer.from(expectedHex, 'hex');
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}

function createToken() {
    return crypto.randomBytes(32).toString('base64url');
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

function buildSessionResponse(userRow, sessionRow, token) {
    const user = toPublicUser(userRow);
    return {
        user,
        session: {
            token,
            sessionId: sessionRow.id,
            userId: user.id,
            user,
            createdAt: new Date(sessionRow.created_at).toISOString(),
            expiresAt: new Date(sessionRow.expires_at).toISOString(),
        },
    };
}

async function issueSession(userRow, metadata = {}) {
    const token = createToken();
    const id = crypto.randomUUID();
    const session = await withTransaction(async (client) => {
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [userRow.id]);
        await client.query(
            `DELETE FROM auth_sessions
             WHERE user_id = $1
               AND (expires_at <= NOW() OR revoked_at < NOW() - INTERVAL '30 days')`,
            [userRow.id]
        );

        const { rows } = await client.query(
            `INSERT INTO auth_sessions
                (id, user_id, token_hash, expires_at, user_agent, ip_address)
             VALUES ($1, $2, $3, NOW() + ($4::int * INTERVAL '1 day'), $5, $6)
             RETURNING id, created_at, expires_at`,
            [
                id,
                userRow.id,
                hashToken(token),
                SESSION_TTL_DAYS,
                String(metadata.userAgent || '').slice(0, 500) || null,
                String(metadata.ipAddress || '').slice(0, 64) || null,
            ]
        );

        await client.query(
            `WITH ranked_sessions AS (
                SELECT id, ROW_NUMBER() OVER (
                    ORDER BY CASE WHEN id = $2 THEN 0 ELSE 1 END, created_at DESC, id DESC
                ) AS position
                FROM auth_sessions
                WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
             )
             UPDATE auth_sessions
             SET revoked_at = NOW()
             WHERE id IN (
                SELECT id FROM ranked_sessions WHERE position > $3
             )`,
            [userRow.id, id, 10]
        );

        return rows[0];
    });

    return buildSessionResponse(userRow, session, token);
}

async function authenticateToken(token) {
    if (!token || typeof token !== 'string' || token.length > 200) {
        throw new AppError('Unauthorized or expired session.', 401);
    }

    const { rows } = await query(
        `SELECT u.*, s.id AS session_id
         FROM auth_sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = $1
           AND s.revoked_at IS NULL
           AND s.expires_at > NOW()
         LIMIT 1`,
        [hashToken(token)]
    );

    if (!rows[0]) throw new AppError('Unauthorized or expired session.', 401);

    await query(
        'UPDATE auth_sessions SET last_used_at = NOW() WHERE id = $1',
        [rows[0].session_id]
    );

    return {
        record: rows[0],
        user: toPublicUser(rows[0]),
        sessionId: rows[0].session_id,
        tokenHash: hashToken(token),
    };
}

async function signUp(input = {}, metadata = {}) {
    const email = String(input.email || '').trim().toLowerCase();
    const username = String(input.username || email.split('@')[0] || 'Trader').trim();
    const password = String(input.password || '');

    if (!EMAIL_REGEX.test(email)) throw new AppError('Please enter a valid email address.', 400);
    if (username.length < 2) throw new AppError('Username must be at least 2 characters.', 400);
    if (password.length < 8) throw new AppError('Password must be at least 8 characters.', 400);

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

    return issueSession(rows[0], metadata);
}

async function login(input = {}, metadata = {}) {
    const email = String(input.email || '').trim().toLowerCase();
    const password = String(input.password || '');

    if (!EMAIL_REGEX.test(email) || !password) {
        throw new AppError('Valid email and password are required.', 400);
    }

    const { rows } = await query('SELECT * FROM users WHERE email = $1 LIMIT 1', [email]);
    if (!rows[0] || !verifyPassword(password, rows[0].salt, rows[0].password_hash)) {
        throw new AppError('Invalid email or password.', 401);
    }

    return issueSession(rows[0], metadata);
}

async function demoLogin(metadata = {}) {
    const demoEmail = 'demo@ryaion.local';
    let { rows } = await query('SELECT * FROM users WHERE email = $1 LIMIT 1', [demoEmail]);

    if (!rows[0]) {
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

    return issueSession(rows[0], metadata);
}

async function refreshSession(token) {
    const current = await authenticateToken(token);
    const nextToken = createToken();
    const session = await withTransaction(async (client) => {
        const { rows } = await client.query(
            `UPDATE auth_sessions
             SET token_hash = $1,
                 expires_at = NOW() + ($2::int * INTERVAL '1 day'),
                 last_used_at = NOW()
             WHERE id = $3 AND token_hash = $4
               AND revoked_at IS NULL AND expires_at > NOW()
             RETURNING id, created_at, expires_at`,
            [hashToken(nextToken), SESSION_TTL_DAYS, current.sessionId, current.tokenHash]
        );
        return rows[0] || null;
    });

    if (!session) throw new AppError('Session could not be refreshed.', 401);
    return buildSessionResponse(current.record, session, nextToken);
}

async function revokeSession(token) {
    if (!token) return { success: true };
    await query(
        `UPDATE auth_sessions
         SET revoked_at = NOW()
         WHERE token_hash = $1 AND revoked_at IS NULL`,
        [hashToken(token)]
    );
    return { success: true };
}

async function listSessions(userId, currentSessionId) {
    const { rows } = await query(
        `SELECT id, created_at, last_used_at, expires_at, user_agent, ip_address
         FROM auth_sessions
         WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
         ORDER BY last_used_at DESC NULLS LAST`,
        [userId]
    );

    return {
        sessions: rows.map((row) => ({
            id: row.id,
            createdAt: new Date(row.created_at).toISOString(),
            lastUsedAt: row.last_used_at ? new Date(row.last_used_at).toISOString() : null,
            expiresAt: new Date(row.expires_at).toISOString(),
            userAgent: row.user_agent,
            ipAddress: row.ip_address,
            current: row.id === currentSessionId,
        })),
    };
}

async function revokeSessionById(userId, sessionId) {
    const { rowCount } = await query(
        `UPDATE auth_sessions
         SET revoked_at = NOW()
         WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL`,
        [sessionId, userId]
    );
    if (!rowCount) throw new AppError('Session was not found or is already revoked.', 404);
    return { success: true };
}

async function revokeOtherSessions(userId, currentSessionId) {
    const { rowCount } = await query(
        `UPDATE auth_sessions
         SET revoked_at = NOW()
         WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL`,
        [userId, currentSessionId]
    );
    return { success: true, revokedCount: rowCount };
}

async function updateProfile(userId, input = {}) {
    const username = String(input.username || '').trim();
    if (username.length < 2) throw new AppError('Username must be at least 2 characters.', 400);

    const { rows } = await query(
        `UPDATE users SET username = $1, updated_at = NOW()
         WHERE id = $2 RETURNING *`,
        [username, userId]
    );

    if (!rows[0]) throw new AppError('User account no longer exists.', 404);
    return { user: toPublicUser(rows[0]) };
}

async function changePassword(userId, input = {}, currentSessionId) {
    const currentPassword = String(input.currentPassword || '');
    const newPassword = String(input.newPassword || '');
    if (newPassword.length < 8) throw new AppError('New password must be at least 8 characters.', 400);

    const result = await withTransaction(async (client) => {
        const { rows } = await client.query(
            'SELECT * FROM users WHERE id = $1 FOR UPDATE',
            [userId]
        );
        const user = rows[0];
        if (!user) throw new AppError('User account no longer exists.', 404);
        if (user.role === 'demo') throw new AppError('Demo account password cannot be changed.', 403);
        if (!verifyPassword(currentPassword, user.salt, user.password_hash)) {
            throw new AppError('Current password is incorrect.', 400);
        }

        const nextSalt = crypto.randomBytes(16).toString('hex');
        const nextHash = hashPassword(newPassword, nextSalt);
        await client.query(
            'UPDATE users SET password_hash = $1, salt = $2, updated_at = NOW() WHERE id = $3',
            [nextHash, nextSalt, userId]
        );

        const revoked = await client.query(
            'UPDATE auth_sessions SET revoked_at = NOW() WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL',
            [userId, currentSessionId]
        );
        return revoked.rowCount;
    });

    return { success: true, revokedCount: result };
}

module.exports = {
    authenticateToken,
    signUp,
    login,
    demoLogin,
    refreshSession,
    revokeSession,
    listSessions,
    revokeSessionById,
    revokeOtherSessions,
    updateProfile,
    changePassword,
};
