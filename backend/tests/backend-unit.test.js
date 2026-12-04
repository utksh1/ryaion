const test = require('node:test');
const assert = require('node:assert/strict');
const AppError = require('../lib/AppError');
const { executeTrade } = require('../services/portfolioService');

process.env.NODE_ENV = 'production';
process.env.ALLOWED_ORIGINS = 'https://app.example.test';

const { createApp } = require('../app');

async function requestApp(path, headers = {}, options = {}) {
    const server = createApp().listen(0, '127.0.0.1');

    await new Promise((resolve, reject) => {
        server.once('listening', resolve);
        server.once('error', reject);
    });

    try {
        const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
            ...options,
            headers,
        });
        const body = await response.json();
        return { response, body };
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
        });
    }
}

test('AppError preserves its message and HTTP status', () => {
    const error = new AppError('Invalid request.', 400);

    assert.equal(error.message, 'Invalid request.');
    assert.equal(error.status, 400);
    assert.equal(error.name, 'AppError');
});

test('AppError defaults to an internal server error status', () => {
    const error = new AppError('Unexpected failure.');

    assert.equal(error.status, 500);
});

test('createApp mounts routes and returns a JSON 404 for unknown paths', async () => {
    const { response, body } = await requestApp('/route-that-does-not-exist');

    assert.equal(response.status, 404);
    assert.equal(body.error, 'Route not found.');
});

test('CORS allows an explicitly configured origin', async () => {
    const { response } = await requestApp('/route-that-does-not-exist', {
        origin: 'https://app.example.test',
    });

    assert.equal(response.headers.get('access-control-allow-origin'), 'https://app.example.test');
    assert.equal(response.headers.get('access-control-allow-credentials'), 'true');
});

test('CORS rejects unlisted origins and arbitrary Vercel deployments', async (t) => {
    const log = t.mock.method(console, 'error', () => {});
    for (const origin of ['https://attacker.example.test', 'https://untrusted.vercel.app']) {
        const { response, body } = await requestApp('/route-that-does-not-exist', { origin });

        assert.equal(response.status, 403);
        assert.equal(body.error, 'Origin not allowed by CORS');
        assert.equal(response.headers.get('access-control-allow-origin'), null);
    }
    assert.equal(log.mock.callCount(), 2);
    for (const { arguments: [message, error] } of log.mock.calls) {
        assert.equal(message, 'Unhandled request error:');
        assert.ok(error instanceof Error);
        assert.equal(error.status, 403);
    }
});

test('malformed JSON returns a 400 and logs only parser metadata', async (t) => {
    const log = t.mock.method(console, 'error', () => {});
    const { response, body } = await requestApp(
        '/api/auth/signup',
        { 'content-type': 'application/json' },
        { method: 'POST', body: '{"password": private-input}' }
    );

    assert.equal(response.status, 400);
    assert.equal(typeof body.error, 'string');
    assert.equal(log.mock.callCount(), 1);
    assert.deepEqual(log.mock.calls[0].arguments, [
        'Unhandled request error:',
        { type: 'entity.parse.failed', status: 400 },
    ]);
});

test('executeTrade rejects a missing stock symbol', async () => {
    await assert.rejects(
        executeTrade('user-1', { qty: 1, price: 100 }),
        (error) => error instanceof AppError && error.status === 400
    );
});

test('executeTrade rejects a non-positive or fractional quantity', async () => {
    for (const qty of [0, -1, 1.5, 'invalid']) {
        await assert.rejects(
            executeTrade('user-1', { symbol: 'TCS', qty, price: 100 }),
            (error) => error instanceof AppError && error.status === 400
        );
    }
});

test('executeTrade rejects a non-positive or invalid price', async () => {
    for (const price of [0, -1, 'invalid', Number.NaN]) {
        await assert.rejects(
            executeTrade('user-1', { symbol: 'TCS', qty: 1, price }),
            (error) => error instanceof AppError && error.status === 400
        );
    }
});
