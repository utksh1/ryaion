const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const databaseUrl = process.env.TEST_DATABASE_URL;

if (databaseUrl) {
    process.env.DATABASE_URL = databaseUrl;
    process.env.AUTH_SECRET = 'ryaion-integration-test-secret';
}

const { initSchema, query, pool } = databaseUrl ? require('../db/postgres') : {};
const { createApp } = databaseUrl ? require('../app') : {};

test('HTTP API and PostgreSQL integration', { skip: !databaseUrl }, async (t) => {
    await initSchema();

    const app = createApp();
    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve, reject) => {
        server.once('listening', resolve);
        server.once('error', reject);
    });

    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const email = `ci-${crypto.randomUUID()}@example.test`;
    const password = 'test-password-123';
    let token;
    let userId;

    async function request(path, options = {}) {
        const response = await fetch(`${baseUrl}${path}`, {
            ...options,
            headers: {
                'content-type': 'application/json',
                ...(options.headers || {}),
            },
        });
        const body = await response.json();
        return { response, body };
    }

    try {
        await t.test('health route confirms PostgreSQL connectivity', async () => {
            const { response, body } = await request('/health');
            assert.equal(response.status, 200);
            assert.equal(body.ok, true);
            assert.equal(body.database, 'connected');
        });

        await t.test('signup creates a user and returns a session', async () => {
            const { response, body } = await request('/api/auth/signup', {
                method: 'POST',
                body: JSON.stringify({ email, username: 'CI User', password }),
            });

            assert.equal(response.status, 201);
            assert.equal(body.user.email, email);
            assert.ok(body.session.token);
            token = body.session.token;
            userId = body.user.id;
        });

        await t.test('duplicate signup returns a conflict', async () => {
            const { response } = await request('/api/auth/signup', {
                method: 'POST',
                body: JSON.stringify({ email, username: 'CI User', password }),
            });
            assert.equal(response.status, 409);
        });

        await t.test('protected routes reject missing credentials', async () => {
            const { response, body } = await request('/api/auth/me');
            assert.equal(response.status, 401);
            assert.match(body.error, /unauthorized/i);
        });

        await t.test('login returns a usable bearer token', async () => {
            const { response, body } = await request('/api/auth/login', {
                method: 'POST',
                body: JSON.stringify({ email, password }),
            });

            assert.equal(response.status, 200);
            assert.ok(body.session.token);
            token = body.session.token;
        });

        await t.test('authenticated profile route returns the current user', async () => {
            const { response, body } = await request('/api/auth/me', {
                headers: { authorization: `Bearer ${token}` },
            });
            assert.equal(response.status, 200);
            assert.equal(body.user.id, userId);
        });

        await t.test('portfolio route creates and returns a user portfolio', async () => {
            const { response, body } = await request('/api/portfolio', {
                headers: { authorization: `Bearer ${token}` },
            });
            assert.equal(response.status, 200);
            assert.equal(typeof body.cashBalance, 'number');
            assert.ok(Array.isArray(body.holdings));
            assert.ok(Array.isArray(body.history));
        });

        await t.test('trade route persists a buy and a sell', async () => {
            const headers = { authorization: `Bearer ${token}` };
            const before = await request('/api/portfolio', { headers });
            const beforeCash = before.body.cashBalance;

            const buy = await request('/api/portfolio/trade', {
                method: 'POST',
                headers,
                body: JSON.stringify({ symbol: 'CI_TEST', side: 'BUY', qty: 2, price: 10 }),
            });
            assert.equal(buy.response.status, 200);
            assert.equal(buy.body.cashBalance, beforeCash - 20);
            assert.ok(buy.body.holdings.some((holding) => holding.symbol === 'CI_TEST' && holding.qty === 2));

            const sell = await request('/api/portfolio/trade', {
                method: 'POST',
                headers,
                body: JSON.stringify({ symbol: 'CI_TEST', side: 'SELL', qty: 1, price: 12 }),
            });
            assert.equal(sell.response.status, 200);
            assert.ok(sell.body.holdings.some((holding) => holding.symbol === 'CI_TEST' && holding.qty === 1));
        });

        await t.test('invalid trade input returns a client error', async () => {
            const { response, body } = await request('/api/portfolio/trade', {
                method: 'POST',
                headers: { authorization: `Bearer ${token}` },
                body: JSON.stringify({ symbol: 'CI_TEST', side: 'BUY', qty: 0, price: 10 }),
            });
            assert.equal(response.status, 400);
            assert.match(body.error, /quantity/i);
        });

        await t.test('reset route restores the seeded portfolio', async () => {
            const { response, body } = await request('/api/portfolio/reset', {
                method: 'POST',
                headers: { authorization: `Bearer ${token}` },
            });
            assert.equal(response.status, 200);
            assert.equal(body.cashBalance, 1_000_000);
            assert.ok(!body.holdings.some((holding) => holding.symbol === 'CI_TEST'));
        });
    } finally {
        if (userId) {
            await query('DELETE FROM users WHERE id = $1', [userId]);
        }
        await new Promise((resolve) => server.close(resolve));
        await pool.end();
    }
});
