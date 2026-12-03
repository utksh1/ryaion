const cheerio = require('cheerio');
const fetch = require('node-fetch');

const STOCK_SYMBOLS = {
    RELIANCE: 'RELIANCE',
    TCS: 'TCS',
    HDFCBANK: 'HDFCBANK',
    INFY: 'INFY',
    ICICIBANK: 'ICICIBANK',
    HINDUNILVR: 'HINDUNILVR',
    SBIN: 'SBIN',
    BHARTIARTL: 'BHARTIARTL',
    ITC: 'ITC',
    KOTAKBANK: 'KOTAKBANK',
    LT: 'LT',
    AXISBANK: 'AXISBANK',
    ASIANPAINT: 'ASIANPAINT',
    MARUTI: 'MARUTI',
    SUNPHARMA: 'SUNPHARMA',
    TATAMOTORS: 'TATAMOTORS',
    TATASTEEL: 'TATASTEEL',
    WIPRO: 'WIPRO',
    ZOMATO: 'ZOMATO',
    PAYTM: 'PAYTM',
};

const YAHOO_TICKER_MAP = {
    ZOMATO: 'ETERNAL.NS',
    TATAMOTORS: 'TMCV.NS',
    NIFTY50: '^NSEI',
    NIFTY: '^NSEI',
    SENSEX: '^BSESN',
};

const YAHOO_HEADERS = {
    'User-Agent': 'Mozilla/5.0',
    Accept: 'application/json',
};

function toYahooTicker(symbol) {
    const clean = symbol.toUpperCase().replace(':NSE', '');
    return YAHOO_TICKER_MAP[clean] || `${clean}.NS`;
}

async function fetchYahooSparkBatch(tickers) {
    const joined = tickers.map((t) => encodeURIComponent(t)).join(',');
    const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];

    let lastError = null;
    for (const host of hosts) {
        try {
            const url = `https://${host}/v8/finance/spark?symbols=${joined}&range=2d&interval=1d`;
            const response = await fetch(url, { headers: YAHOO_HEADERS, timeout: 10000 });
            if (!response.ok) {
                throw new Error(`${host} HTTP ${response.status}`);
            }
            const json = await response.json();
            if (json && typeof json === 'object' && Object.keys(json).length > 0) {
                return json;
            }
            throw new Error(`${host} returned empty spark payload`);
        } catch (err) {
            lastError = err;
        }
    }

    throw lastError || new Error('Failed to fetch Yahoo spark batch');
}

function parseSparkEntry(entry) {
    if (!entry) return null;
    const closes = Array.isArray(entry.close) ? entry.close.filter((v) => typeof v === 'number') : [];
    const priceRaw =
        typeof entry.fulldayPrice === 'number'
            ? entry.fulldayPrice
            : closes.length > 0
              ? closes[closes.length - 1]
              : 0;
    if (!priceRaw || priceRaw <= 0) return null;

    const price = Number(priceRaw.toFixed(2));
    const prevClose = Number(entry.chartPreviousClose ?? entry.previousClose ?? (closes.length > 1 ? closes[0] : price));
    const change =
        typeof entry.fulldayChange === 'number'
            ? Number(entry.fulldayChange.toFixed(2))
            : Number((price - prevClose).toFixed(2));
    const changePct =
        typeof entry.fulldayChangePercent === 'number'
            ? entry.fulldayChangePercent
            : prevClose > 0
              ? ((price - prevClose) / prevClose) * 100
              : 0;

    return {
        price,
        change,
        changePercent: `${changePct.toFixed(2)}%`,
    };
}

async function fetchBatchMarketData(symbols, indices) {
    const tickerPairs = [
        ...indices.map((idx) => ({ type: 'index', key: idx.toUpperCase(), ticker: toYahooTicker(idx) })),
        ...symbols.map((sym) => ({ type: 'stock', key: sym.toUpperCase(), ticker: toYahooTicker(sym) })),
    ];

    const sparkMap = await fetchYahooSparkBatch(tickerPairs.map((p) => p.ticker));
    const now = new Date().toISOString();

    const indexMap = {};
    const stockMap = {};

    for (const item of tickerPairs) {
        const parsed = parseSparkEntry(sparkMap[item.ticker]);
        if (!parsed) continue;
        if (item.type === 'index') {
            indexMap[item.key] = {
                index: item.key,
                value: parsed.price,
                change: parsed.change,
                changePercent: parsed.changePercent,
                timestamp: now,
            };
        } else {
            stockMap[item.key] = {
                symbol: item.key,
                price: parsed.price,
                change: parsed.change,
                changePercent: parsed.changePercent,
                exchange: 'NSE',
                timestamp: now,
            };
        }
    }

    return { indexMap, stockMap };
}

async function fetchYahooChartMeta(ticker) {
    const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
    let lastError = null;

    for (const host of hosts) {
        try {
            const url = `https://${host}/v8/finance/chart/${encodeURIComponent(ticker)}?interval=1d&range=2d`;
            const response = await fetch(url, { headers: YAHOO_HEADERS, timeout: 8000 });
            if (!response.ok) throw new Error(`${host} HTTP ${response.status}`);
            const json = await response.json();
            const meta = json?.chart?.result?.[0]?.meta;
            if (!meta || typeof meta.regularMarketPrice !== 'number' || meta.regularMarketPrice <= 0) {
                throw new Error(`Invalid Yahoo quote payload for ${ticker}`);
            }

            const price = Number(meta.regularMarketPrice.toFixed(2));
            const prevClose = Number(meta.chartPreviousClose ?? meta.previousClose ?? price);
            const change =
                typeof meta.regularMarketChange === 'number'
                    ? Number(meta.regularMarketChange.toFixed(2))
                    : Number((price - prevClose).toFixed(2));
            const changePctNum =
                typeof meta.regularMarketChangePercent === 'number'
                    ? meta.regularMarketChangePercent
                    : prevClose > 0
                      ? ((price - prevClose) / prevClose) * 100
                      : 0;

            return {
                price,
                change,
                changePercent: `${changePctNum.toFixed(2)}%`,
            };
        } catch (err) {
            lastError = err;
        }
    }
    throw lastError || new Error(`Failed to fetch ${ticker}`);
}

async function fetchGoogleStockFallback(cleanSymbol) {
    const url = `https://www.google.com/finance/quote/${cleanSymbol}:NSE`;
    const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 8000 });
    const html = await response.text();
    const $ = cheerio.load(html);
    const priceText = $('[data-last-price]').attr('data-last-price') || $('div.YMlKec.fxKbKc').first().text() || '';
    const changeText = $('div.JwB6zf').first().text() || '';
    const changeMatch = changeText.match(/([+-]?[\d,.]+)\s*\(([+-]?[\d.]+%)\)/);
    return {
        symbol: cleanSymbol,
        price: parseFloat(priceText.replace(/[₹,]/g, '')) || 0,
        change: changeMatch ? parseFloat(changeMatch[1].replace(/,/g, '')) : 0,
        changePercent: changeMatch ? changeMatch[2] : '0%',
        exchange: 'NSE',
        timestamp: new Date().toISOString(),
    };
}

async function fetchStockPrice(symbol) {
    const cleanSymbol = symbol.toUpperCase().replace(':NSE', '');
    try {
        const quote = await fetchYahooChartMeta(toYahooTicker(cleanSymbol));
        return {
            symbol: cleanSymbol,
            price: quote.price,
            change: quote.change,
            changePercent: quote.changePercent,
            exchange: 'NSE',
            timestamp: new Date().toISOString(),
        };
    } catch {
        try {
            return await fetchGoogleStockFallback(cleanSymbol);
        } catch (error) {
            return { symbol: cleanSymbol, error: error.message };
        }
    }
}

async function fetchMarketIndex(indexName) {
    const cleanIndex = indexName.toUpperCase();
    const yahooTicker = YAHOO_TICKER_MAP[cleanIndex];
    if (!yahooTicker) {
        return { index: indexName, error: 'Unknown index' };
    }
    try {
        const quote = await fetchYahooChartMeta(yahooTicker);
        return {
            index: cleanIndex,
            value: quote.price,
            change: quote.change,
            changePercent: quote.changePercent,
            timestamp: new Date().toISOString(),
        };
    } catch (error) {
        return { index: indexName, error: error.message };
    }
}

async function fetchMultipleStocks(symbols) {
    return Promise.all(symbols.map((symbol) => fetchStockPrice(symbol)));
}

module.exports = {
    fetchBatchMarketData,
    fetchStockPrice,
    fetchMarketIndex,
    fetchMultipleStocks,
    STOCK_SYMBOLS,
};
