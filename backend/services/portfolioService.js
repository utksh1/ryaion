const crypto = require('crypto');
const { query } = require('../db/postgres');
const AppError = require('../lib/AppError');

function createSeedPortfolio() {
    const now = new Date().toISOString();
    return {
        cashBalance: 1_000_000,
        holdings: [
            { symbol: 'RELIANCE', qty: 25, avgPrice: 2450 },
            { symbol: 'ZOMATO', qty: 1000, avgPrice: 110 },
            { symbol: 'HDFCBANK', qty: 50, avgPrice: 1600 },
        ],
        history: [
            { id: 'seed-1', symbol: 'RELIANCE', side: 'BUY', qty: 25, price: 2450, total: 61250, timestamp: now },
            { id: 'seed-2', symbol: 'ZOMATO', side: 'BUY', qty: 1000, price: 110, total: 110000, timestamp: now },
            { id: 'seed-3', symbol: 'HDFCBANK', side: 'BUY', qty: 50, price: 1600, total: 80000, timestamp: now },
        ],
    };
}

function mapPortfolioRow(row) {
    return {
        cashBalance: Number(row.cash_balance),
        holdings: Array.isArray(row.holdings) ? row.holdings : [],
        history: Array.isArray(row.history) ? row.history : [],
    };
}

async function ensurePortfolio(userId) {
    const existing = await query('SELECT * FROM portfolios WHERE user_id = $1 LIMIT 1', [userId]);
    if (existing.rows.length > 0) {
        return mapPortfolioRow(existing.rows[0]);
    }

    const seed = createSeedPortfolio();
    const { rows } = await query(
        `INSERT INTO portfolios (user_id, cash_balance, holdings, history)
         VALUES ($1, $2, $3::jsonb, $4::jsonb)
         ON CONFLICT (user_id) DO UPDATE SET updated_at = NOW()
         RETURNING *`,
        [userId, seed.cashBalance, JSON.stringify(seed.holdings), JSON.stringify(seed.history)]
    );
    return mapPortfolioRow(rows[0]);
}

async function getPortfolio(userId) {
    return ensurePortfolio(userId);
}

async function executeTrade(userId, input = {}) {
    const symbol = String(input.symbol || '').trim().toUpperCase();
    const side = input.side === 'SELL' ? 'SELL' : 'BUY';
    const qty = Math.floor(Number(input.qty));
    const price = Number(input.price);

    if (!symbol) throw new AppError('Stock symbol is required.', 400);
    if (!Number.isFinite(qty) || qty <= 0) {
        throw new AppError('Quantity must be a positive whole number.', 400);
    }
    if (!Number.isFinite(price) || price <= 0) {
        throw new AppError('Price must be greater than zero.', 400);
    }

    const current = await ensurePortfolio(userId);
    const holdings = current.holdings.map((holding) => ({ ...holding }));
    const idx = holdings.findIndex((holding) => holding.symbol === symbol);
    const total = Number((qty * price).toFixed(2));
    let nextCash = current.cashBalance;

    if (side === 'BUY') {
        if (total > nextCash) {
            throw new AppError(
                `Insufficient cash balance (need ₹${total.toLocaleString()}, available ₹${nextCash.toLocaleString()}).`,
                400
            );
        }

        nextCash = Number((nextCash - total).toFixed(2));
        if (idx >= 0) {
            const existing = holdings[idx];
            const newQty = existing.qty + qty;
            const newAvg = (existing.qty * existing.avgPrice + total) / newQty;
            holdings[idx] = {
                symbol,
                qty: newQty,
                avgPrice: Number(newAvg.toFixed(2)),
            };
        } else {
            holdings.push({ symbol, qty, avgPrice: Number(price.toFixed(2)) });
        }
    } else {
        if (idx === -1 || holdings[idx].qty < qty) {
            const owned = idx >= 0 ? holdings[idx].qty : 0;
            throw new AppError(`Insufficient ${symbol} shares to sell (owned: ${owned}).`, 400);
        }

        nextCash = Number((nextCash + total).toFixed(2));
        const remaining = holdings[idx].qty - qty;
        if (remaining === 0) {
            holdings.splice(idx, 1);
        } else {
            holdings[idx].qty = remaining;
        }
    }

    const record = {
        id: `trd_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
        symbol,
        side,
        qty,
        price: Number(price.toFixed(2)),
        total,
        timestamp: new Date().toISOString(),
    };

    const nextHistory = [record, ...current.history].slice(0, 100);
    const { rows } = await query(
        `UPDATE portfolios
         SET cash_balance = $1, holdings = $2::jsonb, history = $3::jsonb, updated_at = NOW()
         WHERE user_id = $4
         RETURNING *`,
        [nextCash, JSON.stringify(holdings), JSON.stringify(nextHistory), userId]
    );

    if (!rows[0]) throw new AppError('Portfolio was not found.', 404);
    return mapPortfolioRow(rows[0]);
}

async function resetPortfolio(userId) {
    const seed = createSeedPortfolio();
    const { rows } = await query(
        `INSERT INTO portfolios (user_id, cash_balance, holdings, history, updated_at)
         VALUES ($1, $2, $3::jsonb, $4::jsonb, NOW())
         ON CONFLICT (user_id) DO UPDATE
         SET cash_balance = EXCLUDED.cash_balance,
             holdings = EXCLUDED.holdings,
             history = EXCLUDED.history,
             updated_at = NOW()
         RETURNING *`,
        [userId, seed.cashBalance, JSON.stringify(seed.holdings), JSON.stringify(seed.history)]
    );
    return mapPortfolioRow(rows[0]);
}

module.exports = {
    getPortfolio,
    executeTrade,
    resetPortfolio,
};
