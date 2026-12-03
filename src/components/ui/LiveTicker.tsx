import { motion } from "framer-motion";
import { useMarketData } from "../../context/marketDataContext";

export const LiveTicker = () => {
    const { indices, stocks, source, lastUpdated } = useMarketData();

    const featuredSymbols = new Set(['RELIANCE', 'TCS', 'INFY', 'ZOMATO', 'HDFCBANK']);
    const featuredStocks = stocks.filter((s) => featuredSymbols.has(s.symbol));

    const tickerItems = [
        ...indices.map((i) => ({
            text: `${i.name}: ${i.value.toLocaleString()} ${i.change >= 0 ? '▲' : '▼'} ${Math.abs(i.changePercent).toFixed(2)}%`,
            positive: i.change >= 0,
        })),
        ...featuredStocks.map((s) => ({
            text: `${s.symbol}: ₹${s.price.toLocaleString()} ${s.change >= 0 ? '▲' : '▼'} ${Math.abs(s.changePercent).toFixed(2)}%`,
            positive: s.change >= 0,
        })),
        {
            text: source === 'simulated' ? 'MARKET: SIMULATED' : 'MARKET: LIVE',
            positive: null as boolean | null,
        },
        {
            text: `UPDATED: ${lastUpdated ? new Date(lastUpdated).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '--:--'}`,
            positive: null as boolean | null,
        },
    ];

    const renderGroup = (prefix: string) => (
        <div className="flex gap-8 shrink-0 pr-8">
            {tickerItems.map((item, i) => (
                <span key={`${prefix}-${i}`} className="text-xs font-mono text-gray-400 font-bold flex items-center gap-2 whitespace-nowrap">
                    {item.positive === true ? (
                        <span className="w-1.5 h-1.5 bg-market-green rounded-full animate-pulse" />
                    ) : item.positive === false ? (
                        <span className="w-1.5 h-1.5 bg-market-red rounded-full" />
                    ) : (
                        <span className="w-1.5 h-1.5 bg-lavender rounded-full" />
                    )}
                    {item.text}
                </span>
            ))}
        </div>
    );

    return (
        <div className="w-full bg-black/40 border-b border-white/5 overflow-hidden py-2 mb-4 relative flex items-center">
            <div className="absolute left-0 top-0 bottom-0 w-16 bg-gradient-to-r from-obsidian-black to-transparent z-10 pointer-events-none" />
            <div className="absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-obsidian-black to-transparent z-10 pointer-events-none" />

            <motion.div
                className="flex w-max"
                animate={{ x: ['0%', '-50%'] }}
                transition={{ repeat: Infinity, duration: 28, ease: "linear" }}
            >
                {renderGroup('a')}
                {renderGroup('b')}
            </motion.div>
        </div>
    );
};
