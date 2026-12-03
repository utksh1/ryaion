const { Pool } = require('pg');

const connectionString = process.env.DATABASE_URL;

const isLocalDb =
    !connectionString ||
    connectionString.includes('localhost') ||
    connectionString.includes('127.0.0.1');

const pool = connectionString
    ? new Pool({
          connectionString,
          ssl: isLocalDb ? false : { rejectUnauthorized: false },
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
    initSchema,
};
