const { Pool } = require('pg');

const connectionString = process.env.DATABASE_URL;

const isLocalDb =
    !connectionString ||
    connectionString.includes('localhost') ||
    connectionString.includes('127.0.0.1');

const pool = connectionString
    ? new Pool({
          connectionString,
          ssl: isLocalDb ? false : { rejectUnauthorized: true },
          max: 10,
          idleTimeoutMillis: 30_000,
      })
    : null;

async function query(text, params = []) {
    if (!pool) {
        throw new Error('DATABASE_URL is not configured.');
    }
    return pool.query(text, params);
}

async function withTransaction(callback) {
    if (!pool) throw new Error('DATABASE_URL is not configured.');
    const client = await pool.connect();

    try {
        await client.query('BEGIN');
        const result = await callback(client);
        await client.query('COMMIT');
        return result;
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

async function initSchema() {
    if (!pool) {
        console.warn('DATABASE_URL not set; skipping Postgres schema initialization.');
        return false;
    }

    await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            email TEXT UNIQUE NOT NULL,
            username TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'trader',
            password_hash TEXT NOT NULL,
            salt TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS auth_sessions (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            token_hash TEXT NOT NULL UNIQUE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            last_used_at TIMESTAMPTZ,
            expires_at TIMESTAMPTZ NOT NULL,
            revoked_at TIMESTAMPTZ,
            user_agent TEXT,
            ip_address TEXT
        );

        CREATE INDEX IF NOT EXISTS auth_sessions_user_active_idx
            ON auth_sessions (user_id, expires_at)
            WHERE revoked_at IS NULL;

        CREATE TABLE IF NOT EXISTS portfolios (
            user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            cash_balance NUMERIC NOT NULL DEFAULT 1000000,
            holdings JSONB NOT NULL DEFAULT '[]'::jsonb,
            history JSONB NOT NULL DEFAULT '[]'::jsonb,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS stock_prices (
            symbol TEXT PRIMARY KEY,
            price NUMERIC NOT NULL,
            change NUMERIC NOT NULL DEFAULT 0,
            change_percent TEXT NOT NULL DEFAULT '0%',
            exchange TEXT NOT NULL DEFAULT 'NSE',
            last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS market_indices (
            symbol TEXT PRIMARY KEY,
            value NUMERIC NOT NULL,
            change NUMERIC NOT NULL DEFAULT 0,
            change_percent TEXT NOT NULL DEFAULT '0%',
            last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);

    return true;
}

module.exports = {
    pool,
    query,
    withTransaction,
    initSchema,
};
