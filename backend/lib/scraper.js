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

// Map internal symbols to Yahoo Finance NSE/BSE tickers
const YAHOO_TICKER_MAP = {
    ZOMATO: 'ETERNAL.NS',
    TATAMOTORS: 'TMCV.NS',
    NIFTY50: '^NSEI',
    NIFTY: '^NSEI',
    SENSEX: '^BSESN',
};

const FETCH_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    Accept: 'application/json, text/html;q=0.9',
};

async function fetchYahooChartMeta(ticker) {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?interval=1d&range=2d`;
    const response = await fetch(url, { headers: FETCH_HEADERS, timeout: 8000 });
    if (!response.ok) {
        throw new Error(`Yahoo HTTP ${response.status}`);
    }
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
        high: Number((meta.regularMarketDayHigh ?? price).toFixed(2)),
        low: Number((meta.regularMarketDayLow ?? price).toFixed(2)),
    };
}

async function fetchGoogleStockFallback(cleanSymbol) {
    const url = `https://www.google.com/finance/quote/${cleanSymbol}:NSE`;
    const response = await fetch(url, { headers: FETCH_HEADERS, timeout: 8000 });
    const html = await response.text();
    const $ = cheerio.load(html);

    const priceElement = $('[data-last-price]');
    const priceText = priceElement.attr('data-last-price') || $('div.YMlKec.fxKbKc').first().text() || '';
    const changeText = $('div.JwB6zf').first().text() || '';
    const changeMatch = changeText.match(/([+-]?[\d,.]+)\s*\(([+-]?[\d.]+%)\)/);
    const price = parseFloat(priceText.replace(/[₹,]/g, '')) || 0;

    return {
        symbol: cleanSymbol,
        price,
        change: changeMatch ? parseFloat(changeMatch[1].replace(/,/g, '')) : 0,
        changePercent: changeMatch ? changeMatch[2] : '0%',
        exchange: 'NSE',
        timestamp: new Date().toISOString(),
    };
}

async function fetchGoogleIndexFallback(cleanIndex) {
    let url;
    if (cleanIndex === 'NIFTY50' || cleanIndex === 'NIFTY') {
        url = 'https://www.google.com/finance/quote/NIFTY_50:INDEXNSE';
    } else if (cleanIndex === 'SENSEX') {
        url = 'https://www.google.com/finance/quote/SENSEX:INDEXBOM';
    } else {
        throw new Error('Unknown index');
    }

    const response = await fetch(url, { headers: FETCH_HEADERS, timeout: 8000 });
    const html = await response.text();
    const $ = cheerio.load(html);
    const price = $('div.YMlKec.fxKbKc').first().text() || '';
    const changeText = $('div.JwB6zf').first().text() || '';
    const changeMatch = changeText.match(/([+-]?[\d,.]+)\s*\(([+-]?[\d.]+%)\)/);

    return {
        index: cleanIndex,
        value: parseFloat(price.replace(/[₹,]/g, '')) || 0,
        change: changeMatch ? parseFloat(changeMatch[1].replace(/,/g, '')) : 0,
        changePercent: changeMatch ? changeMatch[2] : '0%',
        timestamp: new Date().toISOString(),
    };
}

async function fetchStockPrice(symbol) {
    const cleanSymbol = symbol.toUpperCase().replace(':NSE', '');
    const yahooTicker = YAHOO_TICKER_MAP[cleanSymbol] || `${cleanSymbol}.NS`;

    try {
        const quote = await fetchYahooChartMeta(yahooTicker);
        return {
            symbol: cleanSymbol,
            price: quote.price,
            change: quote.change,
            changePercent: quote.changePercent,
            high: quote.high,
            low: quote.low,
            exchange: 'NSE',
            timestamp: new Date().toISOString(),
        };
    } catch {
        try {
            return await fetchGoogleStockFallback(cleanSymbol);
        } catch (error) {
            console.error(`Error fetching ${symbol}:`, error.message);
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
    } catch {
        try {
            return await fetchGoogleIndexFallback(cleanIndex);
        } catch (error) {
            console.error(`Error fetching ${indexName}:`, error.message);
            return { index: indexName, error: error.message };
        }
    }
}

async function fetchMultipleStocks(symbols) {
    return Promise.all(symbols.map((symbol) => fetchStockPrice(symbol)));
}

module.exports = {
    fetchStockPrice,
    fetchMarketIndex,
    fetchMultipleStocks,
    STOCK_SYMBOLS,
};
