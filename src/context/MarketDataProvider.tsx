import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
    fetchMarketSnapshot,
    type LiveStockData,
    type MarketIndex,
    type MarketSentiment,
} from '../services/marketDataService';
import { MarketDataContext } from './marketDataContext';

const DEFAULT_REFRESH_MS = 30_000;

export const MarketDataProvider = ({ children }: { children: ReactNode }) => {
    const [stocks, setStocks] = useState<LiveStockData[]>([]);
    const [indices, setIndices] = useState<MarketIndex[]>([]);
    const [sentiment, setSentiment] = useState<MarketSentiment>({
        label: 'LOADING...',
        value: 50,
        trend: 'neutral',
    });
    const [source, setSource] = useState<'render' | 'supabase' | 'simulated'>('simulated');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [lastUpdated, setLastUpdated] = useState<string | null>(null);
    const [refreshIntervalMs, setRefreshIntervalMs] = useState(DEFAULT_REFRESH_MS);

    const refresh = useCallback(async () => {
        try {
            const snapshot = await fetchMarketSnapshot();
            setStocks(snapshot.stocks);
            setIndices(snapshot.indices);
            setSentiment(snapshot.sentiment);
            setSource(snapshot.source);
            setLastUpdated(snapshot.lastUpdated);
            setError(null);
        } catch (err) {
            console.error('Market refresh failed:', err);
            setError('Failed to load market data');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void refresh();
        if (refreshIntervalMs <= 0) return;
        const interval = setInterval(() => {
            void refresh();
        }, refreshIntervalMs);
        return () => clearInterval(interval);
    }, [refresh, refreshIntervalMs]);

    const gainers = useMemo(
        () => [...stocks].sort((a, b) => b.changePercent - a.changePercent).slice(0, 3),
        [stocks]
    );

    const losers = useMemo(
        () => [...stocks].sort((a, b) => a.changePercent - b.changePercent).slice(0, 3),
        [stocks]
    );

    return (
        <MarketDataContext.Provider
            value={{
                stocks,
                indices,
                gainers,
                losers,
                sentiment,
                source,
                loading,
                error,
                lastUpdated,
                refreshIntervalMs,
                setRefreshIntervalMs,
                refresh,
            }}
        >
            {children}
        </MarketDataContext.Provider>
    );
};
