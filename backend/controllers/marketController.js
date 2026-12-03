const { query } = require('../db/postgres');
const { fetchStockPrice, fetchMarketIndex } = require('../lib/scraper');

const TRACKED_SYMBOLS = [
    'RELIANCE', 'TCS', 'HDFCBANK', 'INFY', 'ICICIBANK',
    'SBIN', 'ITC', 'BHARTIARTL', 'TATAMOTORS', 'TATASTEEL', 'ZOMATO', 'WIPRO', 'PAYTM',
];

const TRACKED_INDICES = ['NIFTY50', 'SENSEX'];
const STALE_THRESHOLD_MS = 60 * 1000;

const BASELINE_STOCKS = {
    RELIANCE: { name: 'Reliance Industries', price: 1335.7, change: -13.4, changePercent: '-0.99%', marketCap: '19.8T', pe: 28.4, volume: '5.2M' },
    TCS: { name: 'Tata Consultancy Services', price: 2500.0, change: -22.3, changePercent: '-0.88%', marketCap: '14.2T', pe: 30.1, volume: '1.1M' },
    HDFCBANK: { name: 'HDFC Bank', price: 862.0, change: 3.85, changePercent: '0.45%', marketCap: '11.1T', pe: 18.7, volume: '12.5M' },
    INFY: { name: 'Infosys Ltd', price: 1151.8, change: -4.2, changePercent: '-0.36%', marketCap: '7.1T', pe: 26.5, volume: '3.4M' },
    ICICIBANK: { name: 'ICICI Bank', price: 1643.0, change: -7.0, changePercent: '-0.42%', marketCap: '8.4T', pe: 19.2, volume: '7.8M' },
    SBIN: { name: 'State Bank of India', price: 1116.0, change: -17.5, changePercent: '-1.54%', marketCap: '7.2T', pe: 10.9, volume: '11.4M' },
    ITC: { name: 'ITC Limited', price: 299.0, change: -4.5, changePercent: '-1.48%', marketCap: '5.8T', pe: 27.3, volume: '9.6M' },
    BHARTIARTL: { name: 'Bharti Airtel', price: 2053.9, change: 3.9, changePercent: '0.19%', marketCap: '8.9T', pe: 58.2, volume: '3.9M' },
    TATAMOTORS: { name: 'Tata Motors', price: 412.95, change: -7.3, changePercent: '-1.74%', marketCap: '3.2T', pe: 11.8, volume: '8.9M' },
    TATASTEEL: { name: 'Tata Steel Ltd', price: 161.0, change: -0.4, changePercent: '-0.25%', marketCap: '2.1T', pe: 22.4, volume: '14.3M' },
    ZOMATO: { name: 'Zomato Ltd (Eternal)', price: 375.95, change: 2.35, changePercent: '0.63%', marketCap: '1.6T', pe: 120.0, volume: '22.1M' },
    WIPRO: { name: 'Wipro Ltd', price: 190.55, change: -2.47, changePercent: '-1.28%', marketCap: '2.8T', pe: 24.6, volume: '4.1M' },
    PAYTM: { name: 'One 97 Communications', price: 1762.0, change: 15.0, changePercent: '0.86%', marketCap: '0.3T', pe: -15.0, volume: '6.4M' },
};

const BASELINE_INDICES = {
    NIFTY50: { value: 25648.5, change: -21.5, changePercent: '-0.08%' },
    SENSEX: { value: 83367.37, change: -263.32, changePercent: '-0.31%' },
};

let inFlightSync = null;

function parsePercent(val) {
    if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
    const parsed = parseFloat(String(val || '0').replace('%', '').trim());
    return Number.isFinite(parsed) ? parsed : 0;
}

function calculateSentiment(stocks) {
    if (!stocks.length) return { label: 'NEUTRAL DRIFT', value: 50, trend: 'neutral' };
    const avg = stocks.reduce((acc, s) => acc + s.changePercent, 0) / stocks.length;
    if (avg > 1) return { label: 'BULLISH MOMENTUM', value: Math.min(95, 75 + avg * 5), trend: 'bullish' };
    if (avg > 0) return { label: 'MILD OPTIMISM', value: Math.min(75, 55 + avg * 10), trend: 'bullish' };
    if (avg > -1) return { label: 'NEUTRAL DRIFT', value: Math.max(30, 45 + avg * 10), trend: 'neutral' };
    return { label: 'BEARISH PRESSURE', value: Math.max(10, 45 + avg * 5), trend: 'bearish' };
}

async function syncMarketToPostgres({ allowBaselineFallback = true } = {}) {
    if (inFlightSync) {
        return inFlightSync;
    }

    inFlightSync = (async () => {
        const updated = { indices: 0, stocks: 0, liveScraped: 0 };

        const [indexResults, stockResults] = await Promise.all([
            Promise.all(TRACKED_INDICES.map((indexName) => fetchMarketIndex(indexName))),
            Promise.all(TRACKED_SYMBOLS.map((symbol) => fetchStockPrice(symbol))),
        ]);

        for (let i = 0; i < TRACKED_INDICES.length; i += 1) {
            const indexName = TRACKED_INDICES[i];
            const scraped = indexResults[i];
            const validScraped = scraped && !scraped.error && scraped.value > 0;
            const fallback = BASELINE_INDICES[indexName];

            if (validScraped || allowBaselineFallback) {
                const payload = validScraped
                    ? { value: scraped.value, change: scraped.change, changePercent: scraped.changePercent }
                    : fallback;

                await query(
                    `INSERT INTO market_indices (symbol, value, change, change_percent, last_updated)
                     VALUES ($1, $2, $3, $4, NOW())
                     ON CONFLICT (symbol) DO UPDATE
                     SET value = EXCLUDED.value,
                         change = EXCLUDED.change,
                         change_percent = EXCLUDED.change_percent,
                         last_updated = NOW()`,
                    [indexName, payload.value, payload.change, payload.changePercent]
                );
                updated.indices += 1;
                if (validScraped) updated.liveScraped += 1;
            }
        }

        for (let i = 0; i < TRACKED_SYMBOLS.length; i += 1) {
            const symbol = TRACKED_SYMBOLS[i];
            const scraped = stockResults[i];
            const validScraped = scraped && !scraped.error && scraped.price > 0;
            const fallback = BASELINE_STOCKS[symbol];

            if (validScraped || (allowBaselineFallback && fallback)) {
                const payload = validScraped
                    ? {
                          price: scraped.price,
                          change: scraped.change,
                          changePercent: scraped.changePercent,
                          exchange: scraped.exchange || 'NSE',
                      }
                    : {
                          price: fallback.price,
                          change: fallback.change,
                          changePercent: fallback.changePercent,
                          exchange: 'NSE',
                      };

                await query(
                    `INSERT INTO stock_prices (symbol, price, change, change_percent, exchange, last_updated)
                     VALUES ($1, $2, $3, $4, $5, NOW())
                     ON CONFLICT (symbol) DO UPDATE
                     SET price = EXCLUDED.price,
                         change = EXCLUDED.change,
                         change_percent = EXCLUDED.change_percent,
                         exchange = EXCLUDED.exchange,
                         last_updated = NOW()`,
                    [symbol, payload.price, payload.change, payload.changePercent, payload.exchange]
                );
                updated.stocks += 1;
                if (validScraped) updated.liveScraped += 1;
            }
        }

        return updated;
    })();

    try {
        return await inFlightSync;
    } finally {
        inFlightSync = null;
    }
}

async function getSnapshot(_req, res) {
    try {
        let [stocksRes, indicesRes] = await Promise.all([
            query('SELECT * FROM stock_prices ORDER BY symbol ASC'),
            query('SELECT * FROM market_indices ORDER BY symbol ASC'),
        ]);

        const isEmpty = stocksRes.rows.length === 0 || indicesRes.rows.length === 0;
        const newestUpdate = stocksRes.rows.reduce(
            (max, row) => Math.max(max, new Date(row.last_updated).getTime()),
            0
        );
        const isStale = Date.now() - newestUpdate > STALE_THRESHOLD_MS;

        if (isEmpty || isStale) {
            await syncMarketToPostgres({ allowBaselineFallback: isEmpty });
            [stocksRes, indicesRes] = await Promise.all([
                query('SELECT * FROM stock_prices ORDER BY symbol ASC'),
                query('SELECT * FROM market_indices ORDER BY symbol ASC'),
            ]);
        }

        const stocks = stocksRes.rows.map((row) => {
            const symbol = String(row.symbol).toUpperCase();
            const meta = BASELINE_STOCKS[symbol] || {};
            const price = Number(row.price) || 0;
            return {
                symbol,
                name: meta.name || symbol,
                price,
                change: Number(row.change) || 0,
                changePercent: parsePercent(row.change_percent),
                high: Number((price * 1.015).toFixed(2)),
                low: Number((price * 0.985).toFixed(2)),
                volume: meta.volume || '1.0M',
                marketCap: meta.marketCap || '-',
                pe: typeof meta.pe === 'number' ? meta.pe : 22,
                timestamp: new Date(row.last_updated).toISOString(),
            };
        });

        const indices = indicesRes.rows.map((row) => ({
            name: String(row.symbol).toUpperCase(),
            value: Number(row.value) || 0,
            change: Number(row.change) || 0,
            changePercent: parsePercent(row.change_percent),
        }));

        return res.json({
            stocks,
            indices,
            sentiment: calculateSentiment(stocks),
            source: 'render',
            lastUpdated: new Date().toISOString(),
        });
    } catch (err) {
        console.error('Market snapshot error:', err);
        return res.status(500).json({ error: 'Failed to load market snapshot.' });
    }
}

async function triggerSync(_req, res) {
    try {
        const result = await syncMarketToPostgres({ allowBaselineFallback: true });
        return res.json({ success: true, ...result });
    } catch (err) {
        console.error('Market sync error:', err);
        return res.status(500).json({ error: 'Market sync failed.' });
    }
}

module.exports = {
    syncMarketToPostgres,
    getSnapshot,
    triggerSync,
};
