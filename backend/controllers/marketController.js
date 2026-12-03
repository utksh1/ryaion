const { query } = require('../db/postgres');
const { fetchStockPrice, fetchMarketIndex } = require('../lib/scraper');

const TRACKED_SYMBOLS = [
    'RELIANCE', 'TCS', 'HDFCBANK', 'INFY', 'ICICIBANK',
    'SBIN', 'ITC', 'BHARTIARTL', 'TATAMOTORS', 'TATASTEEL', 'ZOMATO', 'WIPRO', 'PAYTM',
];

const TRACKED_INDICES = ['NIFTY50', 'SENSEX'];

const BASELINE_STOCKS = {
    RELIANCE: { name: 'Reliance Industries', price: 2980.5, change: 45.2, changePercent: '1.54%', marketCap: '19.8T', pe: 28.4, volume: '5.2M' },
    TCS: { name: 'Tata Consultancy Services', price: 3950.0, change: -12.5, changePercent: '-0.32%', marketCap: '14.2T', pe: 30.1, volume: '1.1M' },
    HDFCBANK: { name: 'HDFC Bank', price: 1450.75, change: -25.0, changePercent: '-1.69%', marketCap: '11.1T', pe: 18.7, volume: '12.5M' },
    INFY: { name: 'Infosys Ltd', price: 1680.2, change: 18.4, changePercent: '1.10%', marketCap: '7.1T', pe: 26.5, volume: '3.4M' },
    ICICIBANK: { name: 'ICICI Bank', price: 1192.4, change: 14.8, changePercent: '1.26%', marketCap: '8.4T', pe: 19.2, volume: '7.8M' },
    SBIN: { name: 'State Bank of India', price: 812.6, change: -4.1, changePercent: '-0.50%', marketCap: '7.2T', pe: 10.9, volume: '11.4M' },
    ITC: { name: 'ITC Limited', price: 486.3, change: 4.9, changePercent: '1.02%', marketCap: '5.8T', pe: 27.3, volume: '9.6M' },
    BHARTIARTL: { name: 'Bharti Airtel', price: 1485.0, change: 19.2, changePercent: '1.31%', marketCap: '8.9T', pe: 58.2, volume: '3.9M' },
    TATAMOTORS: { name: 'Tata Motors', price: 980.0, change: 32.1, changePercent: '3.45%', marketCap: '3.2T', pe: 11.8, volume: '8.9M' },
    TATASTEEL: { name: 'Tata Steel Ltd', price: 164.85, change: 3.45, changePercent: '2.14%', marketCap: '2.1T', pe: 22.4, volume: '14.3M' },
    ZOMATO: { name: 'Zomato Ltd', price: 185.5, change: 4.5, changePercent: '2.48%', marketCap: '1.6T', pe: 120.0, volume: '22.1M' },
    WIPRO: { name: 'Wipro Ltd', price: 542.8, change: 6.1, changePercent: '1.14%', marketCap: '2.8T', pe: 24.6, volume: '4.1M' },
    PAYTM: { name: 'One 97 Communications', price: 420.15, change: -9.8, changePercent: '-2.28%', marketCap: '0.3T', pe: -15.0, volume: '6.4M' },
};

const BASELINE_INDICES = {
    NIFTY50: { value: 24368.5, change: 142.3, changePercent: '0.59%' },
    SENSEX: { value: 80142.85, change: 428.15, changePercent: '0.54%' },
};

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
    const updated = { indices: 0, stocks: 0, liveScraped: 0 };

    for (const indexName of TRACKED_INDICES) {
        const scraped = await fetchMarketIndex(indexName);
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

    for (const symbol of TRACKED_SYMBOLS) {
        const scraped = await fetchStockPrice(symbol);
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
}

async function getSnapshot(_req, res) {
    try {
        let [stocksRes, indicesRes] = await Promise.all([
            query('SELECT * FROM stock_prices ORDER BY symbol ASC'),
            query('SELECT * FROM market_indices ORDER BY symbol ASC'),
        ]);

        if (stocksRes.rows.length === 0 || indicesRes.rows.length === 0) {
            await syncMarketToPostgres({ allowBaselineFallback: true });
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
