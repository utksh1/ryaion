import { supabase } from '../lib/supabaseClient';
import { apiRequest, isApiConfigured } from '../lib/apiClient';
import { MOCK_STOCKS } from '../data/mockMarketData';

export interface LiveStockData {
    symbol: string;
    name: string;
    price: number;
    change: number;
    changePercent: number;
    high: number;
    low: number;
    volume: string;
    marketCap: string;
    pe: number;
    timestamp: string;
}

export interface MarketIndex {
    name: string;
    value: number;
    change: number;
    changePercent: number;
}

export interface MarketSentiment {
    label: string;
    value: number;
    trend: 'bullish' | 'bearish' | 'neutral';
}

export interface MarketSnapshot {
    stocks: LiveStockData[];
    indices: MarketIndex[];
    sentiment: MarketSentiment;
    source: 'render' | 'supabase' | 'simulated';
    lastUpdated: string;
}

const STOCK_METADATA: Record<string, { name: string; marketCap: string; pe: number; volume: string }> = {
    RELIANCE: { name: 'Reliance Industries', marketCap: '19.8T', pe: 28.4, volume: '5.2M' },
    TCS: { name: 'Tata Consultancy Services', marketCap: '14.2T', pe: 30.1, volume: '1.1M' },
    HDFCBANK: { name: 'HDFC Bank', marketCap: '11.1T', pe: 18.7, volume: '12.5M' },
    INFY: { name: 'Infosys Ltd', marketCap: '7.1T', pe: 26.5, volume: '3.4M' },
    ICICIBANK: { name: 'ICICI Bank', marketCap: '8.4T', pe: 19.2, volume: '7.8M' },
    TATAMOTORS: { name: 'Tata Motors', marketCap: '3.2T', pe: 11.8, volume: '8.9M' },
    TATASTEEL: { name: 'Tata Steel Ltd', marketCap: '2.1T', pe: 22.4, volume: '14.3M' },
    ZOMATO: { name: 'Zomato Ltd', marketCap: '1.6T', pe: 120.0, volume: '22.1M' },
    WIPRO: { name: 'Wipro Ltd', marketCap: '2.8T', pe: 24.6, volume: '4.1M' },
    SBIN: { name: 'State Bank of India', marketCap: '7.2T', pe: 10.9, volume: '11.4M' },
    BHARTIARTL: { name: 'Bharti Airtel', marketCap: '8.9T', pe: 58.2, volume: '3.9M' },
    ITC: { name: 'ITC Limited', marketCap: '5.8T', pe: 27.3, volume: '9.6M' },
    PAYTM: { name: 'One 97 Communications', marketCap: '0.3T', pe: -15.0, volume: '6.4M' },
};

const EXTRA_SIMULATED_STOCKS: Array<{ symbol: string; price: number; change: number; changePercent: number }> = [
    { symbol: 'ICICIBANK', price: 1192.4, change: 14.8, changePercent: 1.26 },
    { symbol: 'TATASTEEL', price: 164.85, change: 3.45, changePercent: 2.14 },
    { symbol: 'BHARTIARTL', price: 1485.0, change: 19.2, changePercent: 1.31 },
    { symbol: 'SBIN', price: 812.6, change: -4.1, changePercent: -0.5 },
    { symbol: 'PAYTM', price: 420.15, change: -9.8, changePercent: -2.28 },
];

const INITIAL_INDICES: MarketIndex[] = [
    { name: 'NIFTY50', value: 24368.5, change: 142.3, changePercent: 0.59 },
    { name: 'SENSEX', value: 80142.85, change: 428.15, changePercent: 0.54 },
];

let simulatedStocksState: LiveStockData[] | null = null;
let simulatedIndicesState: MarketIndex[] | null = null;

function parsePercent(value: unknown): number {
    if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
    if (typeof value === 'string') {
        const parsed = parseFloat(value.replace('%', '').trim());
        return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
}

function buildInitialSimulatedStocks(): LiveStockData[] {
    const now = new Date().toISOString();
    const base = MOCK_STOCKS.map((s) => {
        const meta = STOCK_METADATA[s.symbol];
        return {
            symbol: s.symbol,
            name: meta?.name ?? s.name,
            price: s.price,
            change: s.change,
            changePercent: s.changePercent,
            high: Number((s.price * 1.015).toFixed(2)),
            low: Number((s.price * 0.985).toFixed(2)),
            volume: meta?.volume ?? s.volume,
            marketCap: meta?.marketCap ?? s.marketCap,
            pe: meta?.pe ?? 22,
            timestamp: now,
        };
    });

    const extra = EXTRA_SIMULATED_STOCKS.map((s) => {
        const meta = STOCK_METADATA[s.symbol];
        return {
            symbol: s.symbol,
            name: meta?.name ?? s.symbol,
            price: s.price,
            change: s.change,
            changePercent: s.changePercent,
            high: Number((s.price * 1.018).toFixed(2)),
            low: Number((s.price * 0.984).toFixed(2)),
            volume: meta?.volume ?? '2.5M',
            marketCap: meta?.marketCap ?? '-',
            pe: meta?.pe ?? 20,
            timestamp: now,
        };
    });

    return [...base, ...extra];
}

function stepSimulatedMarket(): { stocks: LiveStockData[]; indices: MarketIndex[] } {
    const now = new Date().toISOString();
    if (!simulatedStocksState) {
        simulatedStocksState = buildInitialSimulatedStocks();
    } else {
        simulatedStocksState = simulatedStocksState.map((stock) => {
            const deltaPct = (Math.random() - 0.48) * 0.6;
            const nextPrice = Math.max(10, Number((stock.price * (1 + deltaPct / 100)).toFixed(2)));
            const baseOpen = stock.price - stock.change;
            const nextChange = Number((nextPrice - baseOpen).toFixed(2));
            const nextChangePct = baseOpen > 0 ? Number(((nextChange / baseOpen) * 100).toFixed(2)) : 0;

            return {
                ...stock,
                price: nextPrice,
                change: nextChange,
                changePercent: nextChangePct,
                high: Math.max(stock.high, nextPrice),
                low: Math.min(stock.low, nextPrice),
                timestamp: now,
            };
        });
    }

    if (!simulatedIndicesState) {
        simulatedIndicesState = INITIAL_INDICES.map((i) => ({ ...i }));
    } else {
        simulatedIndicesState = simulatedIndicesState.map((idx) => {
            const deltaPct = (Math.random() - 0.48) * 0.25;
            const nextVal = Number((idx.value * (1 + deltaPct / 100)).toFixed(2));
            const baseOpen = idx.value - idx.change;
            const nextChange = Number((nextVal - baseOpen).toFixed(2));
            const nextChangePct = baseOpen > 0 ? Number(((nextChange / baseOpen) * 100).toFixed(2)) : 0;
            return {
                ...idx,
                value: nextVal,
                change: nextChange,
                changePercent: nextChangePct,
            };
        });
    }

    return {
        stocks: simulatedStocksState,
        indices: simulatedIndicesState,
    };
}

function mapSupabaseStock(row: Record<string, unknown>): LiveStockData {
    const symbol = String(row.symbol || '').toUpperCase();
    const price = Number(row.price) || 0;
    const change = Number(row.change) || 0;
    const meta = STOCK_METADATA[symbol];
    return {
        symbol,
        name: meta?.name || symbol,
        price,
        change,
        changePercent: parsePercent(row.change_percent),
        high: Number(row.high) || price,
        low: Number(row.low) || price,
        volume: meta?.volume || '0',
        marketCap: meta?.marketCap || '-',
        pe: meta?.pe ?? 22,
        timestamp: String(row.last_updated || new Date().toISOString()),
    };
}

export async function fetchAllStocks(): Promise<LiveStockData[]> {
    if (supabase) {
        try {
            const { data, error } = await supabase.from('stock_prices').select('*');
            if (!error && data && data.length > 0) {
                return data.map((row) => mapSupabaseStock(row as Record<string, unknown>));
            }
        } catch (err) {
            console.warn('Falling back to simulated stock data:', err);
        }
    }
    return stepSimulatedMarket().stocks;
}

export async function fetchLiveStock(symbol: string): Promise<LiveStockData | null> {
    const target = symbol.trim().toUpperCase();
    const stocks = await fetchAllStocks();
    return stocks.find((s) => s.symbol === target) ?? null;
}

export async function fetchMultipleStocks(symbols: string[]): Promise<LiveStockData[]> {
    const targets = new Set(symbols.map((s) => s.trim().toUpperCase()));
    const stocks = await fetchAllStocks();
    return stocks.filter((s) => targets.has(s.symbol));
}

export async function fetchMarketIndices(): Promise<MarketIndex[]> {
    if (supabase) {
        try {
            const { data, error } = await supabase.from('market_indices').select('*');
            if (!error && data && data.length > 0) {
                return data.map((d: Record<string, unknown>) => ({
                    name: String(d.symbol || ''),
                    value: Number(d.value) || 0,
                    change: Number(d.change) || 0,
                    changePercent: parsePercent(d.change_percent),
                }));
            }
        } catch (err) {
            console.warn('Falling back to simulated market indices:', err);
        }
    }
    return stepSimulatedMarket().indices;
}

export function calculateMarketSentiment(stocks: LiveStockData[]): MarketSentiment {
    if (stocks.length === 0) {
        return { label: 'LOADING...', value: 50, trend: 'neutral' };
    }

    const avgChange = stocks.reduce((sum, s) => sum + s.changePercent, 0) / stocks.length;

    if (avgChange > 1) {
        return { label: 'BULLISH MOMENTUM', value: Math.min(95, 75 + avgChange * 5), trend: 'bullish' };
    }
    if (avgChange > 0) {
        return { label: 'MILD OPTIMISM', value: Math.min(75, 55 + avgChange * 10), trend: 'bullish' };
    }
    if (avgChange > -1) {
        return { label: 'NEUTRAL DRIFT', value: Math.max(30, 45 + avgChange * 10), trend: 'neutral' };
    }
    return { label: 'BEARISH PRESSURE', value: Math.max(10, 45 + avgChange * 5), trend: 'bearish' };
}

export async function fetchMarketSnapshot(): Promise<MarketSnapshot> {
    const now = new Date().toISOString();

    if (isApiConfigured) {
        try {
            const remote = await apiRequest<MarketSnapshot>('/api/market/snapshot');
            if (Array.isArray(remote.stocks) && remote.stocks.length > 0) {
                return remote;
            }
        } catch (err) {
            console.warn('Render backend snapshot failed, falling back:', err);
        }
    }

    if (supabase) {
        try {
            const [stocksRes, indicesRes] = await Promise.all([
                supabase.from('stock_prices').select('*'),
                supabase.from('market_indices').select('*'),
            ]);

            if (!stocksRes.error && stocksRes.data && stocksRes.data.length > 0) {
                const stocks = stocksRes.data.map((row) => mapSupabaseStock(row as Record<string, unknown>));
                const indices =
                    !indicesRes.error && indicesRes.data && indicesRes.data.length > 0
                        ? indicesRes.data.map((d: Record<string, unknown>) => ({
                              name: String(d.symbol || ''),
                              value: Number(d.value) || 0,
                              change: Number(d.change) || 0,
                              changePercent: parsePercent(d.change_percent),
                          }))
                        : INITIAL_INDICES;

                return {
                    stocks,
                    indices,
                    sentiment: calculateMarketSentiment(stocks),
                    source: 'supabase',
                    lastUpdated: now,
                };
            }
        } catch (err) {
            console.warn('Supabase snapshot failed, using simulated market:', err);
        }
    }

    const { stocks, indices } = stepSimulatedMarket();
    return {
        stocks,
        indices,
        sentiment: calculateMarketSentiment(stocks),
        source: 'simulated',
        lastUpdated: now,
    };
}

export async function getMarketContext(): Promise<string> {
    const snapshot = await fetchMarketSnapshot();
    const indexContext = snapshot.indices
        .map((i) => `${i.name}: ${i.value.toLocaleString()} (${i.change >= 0 ? '+' : ''}${i.changePercent.toFixed(2)}%)`)
        .join(', ');

    const stockContext = snapshot.stocks
        .slice(0, 8)
        .map((s) => `${s.symbol}: ₹${s.price.toLocaleString()} (${s.change >= 0 ? '+' : ''}${s.changePercent.toFixed(2)}%)`)
        .join(', ');

    return `Current Market Data (${snapshot.source === 'supabase' ? 'Live DB' : 'Simulated Feed'}):
Indices: ${indexContext}
Top Stocks: ${stockContext}
Sentiment: ${snapshot.sentiment.label}
Timestamp: ${new Date().toLocaleTimeString('en-IN')} IST`;
}
