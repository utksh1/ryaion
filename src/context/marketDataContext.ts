import { createContext, useContext } from 'react';
import type { LiveStockData, MarketIndex, MarketSentiment } from '../services/marketDataService';

export interface MarketDataContextValue {
    stocks: LiveStockData[];
    indices: MarketIndex[];
    gainers: LiveStockData[];
    losers: LiveStockData[];
    sentiment: MarketSentiment;
    source: 'render' | 'supabase' | 'simulated';
    loading: boolean;
    error: string | null;
    lastUpdated: string | null;
    refreshIntervalMs: number;
    setRefreshIntervalMs: (ms: number) => void;
    refresh: () => Promise<void>;
}

export const MarketDataContext = createContext<MarketDataContextValue | null>(null);

export function useMarketData(): MarketDataContextValue {
    const ctx = useContext(MarketDataContext);
    if (!ctx) {
        throw new Error('useMarketData must be used inside a MarketDataProvider.');
    }
    return ctx;
}
