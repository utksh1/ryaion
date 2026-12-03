const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const databaseUrl = process.env.TEST_DATABASE_URL;
if (databaseUrl) process.env.DATABASE_URL = databaseUrl;

const { initSchema, query, pool } = require('../db/postgres');
const { createApp } = require('../app');

test('local authentication session lifecycle', { skip: !databaseUrl }, async (t) => {
    await initSchema();

    const app = createApp();
    const server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const email = `auth-test-${crypto.randomUUID()}@ryaion.local`;
    const password = 'test-password-123';

    async function request(path, method = 'GET', token, body) {
        const headers = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        if (body !== undefined) headers['Content-Type'] = 'application/json';
        const response = await fetch(baseUrl + path, {
            method,
            headers,
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        return { status: response.status, data: await response.json() };
    }

    let userId;
    let sessionA;
    let sessionB;

    t.after(async () => {
        if (userId) await query('DELETE FROM users WHERE id = $1', [userId]);
        await new Promise((resolve) => server.close(resolve));
        await pool?.end();
    });

    const signup = await request('/api/auth/signup', 'POST', null, {
        email,
        username: 'Auth Test',
        password,
    });
    assert.equal(signup.status, 201);
    userId = signup.data.user.id;
    sessionA = signup.data.session;

    const stored = await query(
        'SELECT token_hash FROM auth_sessions WHERE id = $1',
        [sessionA.sessionId]
    );
    assert.equal(stored.rows.length, 1);
    assert.notEqual(stored.rows[0].token_hash, sessionA.token);
    assert.equal(stored.rows[0].token_hash.length, 64);

    assert.equal((await request('/api/auth/me', 'GET', sessionA.token)).status, 200);

    const refresh = await request('/api/auth/refresh', 'POST', sessionA.token);
    assert.equal(refresh.status, 200);
    const rotated = refresh.data.session;
    assert.notEqual(rotated.token, sessionA.token);
    assert.equal((await request('/api/auth/me', 'GET', sessionA.token)).status, 401);
    assert.equal((await request('/api/auth/me', 'GET', rotated.token)).status, 200);

    const login = await request('/api/auth/login', 'POST', null, { email, password });
    assert.equal(login.status, 200);
    sessionB = login.data.session;

    const listed = await request('/api/auth/sessions', 'GET', rotated.token);
    assert.equal(listed.status, 200);
    assert.equal(listed.data.sessions.length, 2);

    assert.equal(
        (await request(`/api/auth/sessions/${rotated.sessionId}`, 'DELETE', sessionB.token)).status,
        200
    );
    assert.equal((await request('/api/auth/me', 'GET', rotated.token)).status, 401);

    const loginC = await request('/api/auth/login', 'POST', null, { email, password });
    assert.equal(loginC.status, 200);
    const sessionC = loginC.data.session;

    const revokeOthers = await request('/api/auth/sessions/revoke-others', 'POST', sessionB.token);
    assert.equal(revokeOthers.status, 200);
    assert.equal((await request('/api/auth/me', 'GET', sessionC.token)).status, 401);
    assert.equal((await request('/api/auth/me', 'GET', sessionB.token)).status, 200);

    const changed = await request('/api/auth/password', 'POST', sessionB.token, {
        currentPassword: password,
        newPassword: 'new-test-password-456',
    });
    assert.equal(changed.status, 200);
    assert.equal((await request('/api/auth/me', 'GET', sessionB.token)).status, 200);

    const newLogin = await request('/api/auth/login', 'POST', null, {
        email,
        password: 'new-test-password-456',
    });
    assert.equal(newLogin.status, 200);

    assert.equal((await request('/api/auth/logout', 'POST', newLogin.data.session.token)).status, 200);
    assert.equal((await request('/api/auth/me', 'GET', newLogin.data.session.token)).status, 401);
});
