import { StockCard } from "./StockCard";
import { motion } from "framer-motion";
import { useMarketData } from "../../context/marketDataContext";
import type { LiveStockData } from "../../services/marketDataService";

interface NeuralGridProps {
    filter?: 'all' | 'gainers' | 'losers';
    onStockClick?: (stock: LiveStockData) => void;
}

export const NeuralGrid = ({ filter = 'all', onStockClick }: NeuralGridProps) => {
    const { stocks, loading, error } = useMarketData();

    if (loading) {
        return (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                    <div key={i} className="h-32 bg-white/5 rounded-xl animate-pulse" />
                ))}
            </div>
        );
    }

    const filteredStocks = stocks.filter((stock) => {
        if (filter === 'gainers') return stock.changePercent >= 0;
        if (filter === 'losers') return stock.changePercent < 0;
        return true;
    });

    if (error || filteredStocks.length === 0) {
        return (
            <div className="text-center py-12 text-gray-500 border border-white/5 rounded-xl bg-white/[0.02]">
                <p>{error || 'No stocks match the current filter'}</p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredStocks.map((stock, i) => (
                <motion.div
                    key={stock.symbol}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(i * 0.04, 0.3) }}
                >
                    <StockCard
                        onClick={() => onStockClick?.(stock)}
                        stock={{
                            id: stock.symbol,
                            symbol: stock.symbol,
                            name: stock.name,
                            price: stock.price,
                            change: stock.change,
                            changePercent: stock.changePercent,
                            sentiment:
                                stock.changePercent > 1.5
                                    ? 'hype'
                                    : stock.changePercent > 0.5
                                      ? 'fomo'
                                      : stock.changePercent > -0.5
                                        ? 'neutral'
                                        : 'panic',
                            aura: Math.round(Math.min(100, Math.max(10, 50 + stock.changePercent * 15))),
                            marketCap: stock.marketCap,
                            volume: stock.volume,
                        }}
                    />
                </motion.div>
            ))}
        </div>
    );
};
