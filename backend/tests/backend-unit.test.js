const test = require('node:test');
const assert = require('node:assert/strict');
const AppError = require('../lib/AppError');
const { executeTrade } = require('../services/portfolioService');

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
