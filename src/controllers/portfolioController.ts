import { apiRequest, isApiConfigured } from '../lib/apiClient';

export interface PortfolioHolding {
    symbol: string;
    qty: number;
    avgPrice: number;
}

export interface TradeRecord {
    id: string;
    symbol: string;
    side: 'BUY' | 'SELL';
    qty: number;
    price: number;
    total: number;
    timestamp: string;
}

export interface PortfolioState {
    cashBalance: number;
    holdings: PortfolioHolding[];
    history: TradeRecord[];
}

export interface TradeInput {
    userId?: string;
    token?: string;
    symbol: string;
    side: 'BUY' | 'SELL';
    qty: number;
    price: number;
}

const PORTFOLIO_STORAGE_PREFIX = 'ryaion.portfolio.v1.';

function getStorageKey(userId?: string): string {
    return `${PORTFOLIO_STORAGE_PREFIX}${userId || 'guest'}`;
}

function createInitialPortfolio(): PortfolioState {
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

function savePortfolio(state: PortfolioState, userId?: string): PortfolioState {
    if (typeof localStorage !== 'undefined') {
        localStorage.setItem(getStorageKey(userId), JSON.stringify(state));
    }
    return state;
}

class LocalPortfolioController {
    getPortfolio(userId?: string): PortfolioState {
        if (typeof localStorage === 'undefined') {
            return createInitialPortfolio();
        }
        try {
            const raw = localStorage.getItem(getStorageKey(userId));
            if (!raw) {
                return savePortfolio(createInitialPortfolio(), userId);
            }
            const parsed = JSON.parse(raw) as PortfolioState;
            if (typeof parsed.cashBalance !== 'number' || !Array.isArray(parsed.holdings)) {
                return savePortfolio(createInitialPortfolio(), userId);
            }
            return {
                cashBalance: parsed.cashBalance,
                holdings: parsed.holdings,
                history: Array.isArray(parsed.history) ? parsed.history : [],
            };
        } catch {
            return savePortfolio(createInitialPortfolio(), userId);
        }
    }

    async loadPortfolio(userId?: string, token?: string): Promise<PortfolioState> {
        if (isApiConfigured && token) {
            const remote = await apiRequest<PortfolioState>('/api/portfolio', { token });
            return savePortfolio(remote, userId);
        }
        return this.getPortfolio(userId);
    }

    executeTrade(input: TradeInput): PortfolioState {
        const symbol = input.symbol.trim().toUpperCase();
        const qty = Math.floor(input.qty);
        const price = Number(input.price);

        if (!symbol) {
            throw new Error('Stock symbol is required.');
        }
        if (!Number.isFinite(qty) || qty <= 0) {
            throw new Error('Quantity must be a positive whole number.');
        }
        if (!Number.isFinite(price) || price <= 0) {
            throw new Error('Price must be greater than zero.');
        }

        const current = this.getPortfolio(input.userId);
        const total = Number((qty * price).toFixed(2));
        const holdings = current.holdings.map((h) => ({ ...h }));
        const existingIndex = holdings.findIndex((h) => h.symbol === symbol);

        let nextCash = current.cashBalance;

        if (input.side === 'BUY') {
            if (total > nextCash) {
                throw new Error(
                    `Insufficient cash balance (need ₹${total.toLocaleString()}, available ₹${nextCash.toLocaleString()}).`
                );
            }
            nextCash = Number((nextCash - total).toFixed(2));
            if (existingIndex >= 0) {
                const existing = holdings[existingIndex];
                const newQty = existing.qty + qty;
                const newAvg = (existing.qty * existing.avgPrice + total) / newQty;
                holdings[existingIndex] = {
                    symbol,
                    qty: newQty,
                    avgPrice: Number(newAvg.toFixed(2)),
                };
            } else {
                holdings.push({ symbol, qty, avgPrice: Number(price.toFixed(2)) });
            }
        } else {
            if (existingIndex === -1 || holdings[existingIndex].qty < qty) {
                const owned = existingIndex >= 0 ? holdings[existingIndex].qty : 0;
                throw new Error(`Insufficient ${symbol} shares to sell (owned: ${owned}).`);
            }
            nextCash = Number((nextCash + total).toFixed(2));
            const remaining = holdings[existingIndex].qty - qty;
            if (remaining === 0) {
                holdings.splice(existingIndex, 1);
            } else {
                holdings[existingIndex].qty = remaining;
            }
        }

        const record: TradeRecord = {
            id: `trd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
            symbol,
            side: input.side,
            qty,
            price: Number(price.toFixed(2)),
            total,
            timestamp: new Date().toISOString(),
        };

        return savePortfolio(
            {
                cashBalance: nextCash,
                holdings,
                history: [record, ...current.history].slice(0, 100),
            },
            input.userId
        );
    }

    async executeTradeAsync(input: TradeInput): Promise<PortfolioState> {
        if (isApiConfigured && input.token) {
            const remote = await apiRequest<PortfolioState>('/api/portfolio/trade', {
                method: 'POST',
                token: input.token,
                body: {
                    symbol: input.symbol,
                    side: input.side,
                    qty: input.qty,
                    price: input.price,
                },
            });
            return savePortfolio(remote, input.userId);
        }
        return this.executeTrade(input);
    }

    resetPortfolio(userId?: string): PortfolioState {
        return savePortfolio(createInitialPortfolio(), userId);
    }

    async resetPortfolioAsync(userId?: string, token?: string): Promise<PortfolioState> {
        if (isApiConfigured && token) {
            const remote = await apiRequest<PortfolioState>('/api/portfolio/reset', {
                method: 'POST',
                token,
            });
            return savePortfolio(remote, userId);
        }
        return this.resetPortfolio(userId);
    }
}

export const portfolioController = new LocalPortfolioController();
