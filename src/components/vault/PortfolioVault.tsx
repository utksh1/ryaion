import { useEffect, useState } from "react";
import { GlassCard } from "../ui/GlassCard";
import { CyberButton } from "../ui/CyberButton";
import { TrendingUp, Wallet, DollarSign, History, Plus, AlertCircle } from "lucide-react";
import { cn } from "../../lib/utils";
import { useAuth } from "../../context/authContext";
import { useMarketData } from "../../context/marketDataContext";
import { portfolioController, type PortfolioState } from "../../controllers/portfolioController";

export const PortfolioVault = () => {
    const { user, session } = useAuth();
    const { stocks } = useMarketData();
    const [portfolio, setPortfolio] = useState<PortfolioState>(() =>
        portfolioController.getPortfolio(user?.id)
    );
    const [showHistory, setShowHistory] = useState(false);
    const [orderSymbol, setOrderSymbol] = useState("RELIANCE");
    const [orderQty, setOrderQty] = useState("10");
    const [tradeError, setTradeError] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        if (!session?.token) return;
        portfolioController
            .loadPortfolio(user?.id, session.token)
            .then((remote) => {
                if (active) setPortfolio(remote);
            })
            .catch((err) => console.warn("Portfolio sync failed:", err));
        return () => {
            active = false;
        };
    }, [user?.id, session?.token]);

    const priceMap = new Map(stocks.map((s) => [s.symbol, s.price]));

    const enrichedHoldings = portfolio.holdings.map((h) => {
        const ltp = priceMap.get(h.symbol) ?? h.avgPrice;
        return { ...h, ltp };
    });

    const totalInvested = enrichedHoldings.reduce((acc, h) => acc + h.qty * h.avgPrice, 0);
    const currentValue = enrichedHoldings.reduce((acc, h) => acc + h.qty * h.ltp, 0);
    const totalPnL = currentValue - totalInvested;
    const pnlPercent = totalInvested > 0 ? (totalPnL / totalInvested) * 100 : 0;

    const handleTrade = async (symbol: string, side: 'BUY' | 'SELL', qty: number) => {
        setTradeError(null);
        const price = priceMap.get(symbol) ?? enrichedHoldings.find((h) => h.symbol === symbol)?.ltp ?? 0;
        if (!price) {
            setTradeError(`No live quote available for ${symbol}.`);
            return;
        }
        try {
            const next = await portfolioController.executeTradeAsync({
                userId: user?.id,
                token: session?.token,
                symbol,
                side,
                qty,
                price,
            });
            setPortfolio(next);
        } catch (err: unknown) {
            setTradeError(err instanceof Error ? err.message : 'Order failed.');
        }
    };

    const handleCustomOrder = (side: 'BUY' | 'SELL') => {
        const qty = parseInt(orderQty, 10);
        void handleTrade(orderSymbol, side, Number.isFinite(qty) ? qty : 0);
    };

    return (
        <div className="h-full flex flex-col gap-6 pb-8">
            <div className="flex flex-wrap justify-between items-end gap-2">
                <div>
                    <h2 className="text-3xl font-bricolage text-white">THE VAULT</h2>
                    <div className="text-xs font-mono text-gray-500 mt-0.5">
                        {user ? `ACCOUNT: ${user.username.toUpperCase()}` : 'GUEST VAULT (SIGN IN TO SAVE TO YOUR PROFILE)'}
                    </div>
                </div>
                <div className="text-sm font-mono text-gray-400">SIMULATED PORTFOLIO</div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <GlassCard className="p-6 border-l-4 border-l-white/20">
                    <div className="flex items-center gap-2 mb-2 text-gray-400 text-xs font-mono">
                        <Wallet size={16} /> CASH BALANCE
                    </div>
                    <div className="text-2xl font-mono font-bold">₹{portfolio.cashBalance.toLocaleString()}</div>
                </GlassCard>

                <GlassCard className="p-6 border-l-4 border-l-white/20">
                    <div className="flex items-center gap-2 mb-2 text-gray-400 text-xs font-mono">
                        <DollarSign size={16} /> INVESTED VALUE
                    </div>
                    <div className="text-2xl font-mono font-bold">₹{totalInvested.toLocaleString()}</div>
                </GlassCard>

                <GlassCard
                    className={cn(
                        "p-6 border-l-4",
                        totalPnL >= 0 ? "border-l-market-green" : "border-l-market-red"
                    )}
                >
                    <div className="flex items-center gap-2 mb-2 text-gray-400 text-xs font-mono">
                        <TrendingUp size={16} /> TOTAL P&L
                    </div>
                    <div
                        className={cn(
                            "text-2xl font-mono font-bold",
                            totalPnL >= 0 ? "text-market-green" : "text-market-red"
                        )}
                    >
                        {totalPnL >= 0 ? '+' : ''}₹{Math.round(totalPnL).toLocaleString()}
                        <span className="text-sm ml-2 opacity-80">({pnlPercent.toFixed(2)}%)</span>
                    </div>
                </GlassCard>
            </div>

            {/* Quick Order Ticket */}
            <GlassCard className="p-4 flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 text-xs font-mono text-gray-400 mr-2">
                    <Plus size={14} className="text-lavender" />
                    QUICK ORDER
                </div>
                <select
                    value={orderSymbol}
                    onChange={(e) => setOrderSymbol(e.target.value)}
                    className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-lavender"
                >
                    {(stocks.length > 0 ? stocks.map((s) => s.symbol) : ['RELIANCE', 'TCS', 'HDFCBANK', 'ZOMATO']).map((sym) => (
                        <option key={sym} value={sym} className="bg-[#0a0a12]">
                            {sym} {priceMap.has(sym) ? `(₹${priceMap.get(sym)?.toLocaleString()})` : ''}
                        </option>
                    ))}
                </select>
                <input
                    type="number"
                    min={1}
                    value={orderQty}
                    onChange={(e) => setOrderQty(e.target.value)}
                    className="w-24 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-lavender"
                    placeholder="Qty"
                />
                <button
                    type="button"
                    onClick={() => handleCustomOrder('BUY')}
                    className="px-4 py-2 rounded-lg text-xs font-bold font-mono bg-market-green/20 text-market-green border border-market-green/30 hover:bg-market-green/30 cursor-pointer"
                >
                    BUY
                </button>
                <button
                    type="button"
                    onClick={() => handleCustomOrder('SELL')}
                    className="px-4 py-2 rounded-lg text-xs font-bold font-mono bg-market-red/20 text-market-red border border-market-red/30 hover:bg-market-red/30 cursor-pointer"
                >
                    SELL
                </button>

                {tradeError && (
                    <div className="flex items-center gap-1.5 text-xs text-market-red ml-auto">
                        <AlertCircle size={14} />
                        <span>{tradeError}</span>
                    </div>
                )}
            </GlassCard>

            {/* Holdings / History Table */}
            <GlassCard className="flex-1 overflow-hidden flex flex-col">
                <div className="p-4 border-b border-white/10 flex justify-between items-center">
                    <h3 className="font-bold flex items-center gap-2">
                        <History size={16} /> {showHistory ? 'TRADE HISTORY' : 'ACTIVE POSITIONS'}
                    </h3>
                    <CyberButton variant="ghost" className="text-xs" onClick={() => setShowHistory(!showHistory)}>
                        {showHistory ? 'VIEW POSITIONS' : `VIEW HISTORY (${portfolio.history.length})`}
                    </CyberButton>
                </div>

                <div className="overflow-auto flex-1">
                    {showHistory ? (
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-white/5 text-xs font-mono text-gray-400">
                                <tr>
                                    <th className="p-4">SIDE</th>
                                    <th className="p-4">SYMBOL</th>
                                    <th className="p-4">QTY</th>
                                    <th className="p-4">PRICE</th>
                                    <th className="p-4 text-right">TOTAL</th>
                                    <th className="p-4 text-right">TIME</th>
                                </tr>
                            </thead>
                            <tbody className="text-sm">
                                {portfolio.history.map((tr) => (
                                    <tr key={tr.id} className="border-b border-white/5">
                                        <td className={cn("p-4 font-mono font-bold", tr.side === 'BUY' ? 'text-market-green' : 'text-market-red')}>
                                            {tr.side}
                                        </td>
                                        <td className="p-4 font-bold">{tr.symbol}</td>
                                        <td className="p-4 font-mono">{tr.qty}</td>
                                        <td className="p-4 font-mono">₹{tr.price.toLocaleString()}</td>
                                        <td className="p-4 font-mono text-right">₹{tr.total.toLocaleString()}</td>
                                        <td className="p-4 font-mono text-xs text-gray-400 text-right">
                                            {new Date(tr.timestamp).toLocaleString('en-IN')}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-white/5 text-xs font-mono text-gray-400">
                                <tr>
                                    <th className="p-4">SYMBOL</th>
                                    <th className="p-4">QTY</th>
                                    <th className="p-4">AVG. PRICE</th>
                                    <th className="p-4">LTP</th>
                                    <th className="p-4 text-right">P&L</th>
                                    <th className="p-4 text-center">ACTION</th>
                                </tr>
                            </thead>
                            <tbody className="text-sm">
                                {enrichedHoldings.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="p-8 text-center text-gray-500">
                                            No active holdings. Use Quick Order above to buy a position.
                                        </td>
                                    </tr>
                                ) : (
                                    enrichedHoldings.map((h) => {
                                        const pnl = (h.ltp - h.avgPrice) * h.qty;
                                        const isProfitable = pnl >= 0;

                                        return (
                                            <tr key={h.symbol} className="border-b border-white/5 hover:bg-white/5 transition-colors group">
                                                <td className="p-4 font-bold">{h.symbol}</td>
                                                <td className="p-4 font-mono">{h.qty}</td>
                                                <td className="p-4 font-mono">₹{h.avgPrice.toLocaleString()}</td>
                                                <td className="p-4 font-mono">₹{h.ltp.toLocaleString()}</td>
                                                <td className={cn("p-4 font-mono font-bold text-right", isProfitable ? "text-market-green" : "text-market-red")}>
                                                    {isProfitable ? '+' : ''}₹{Math.round(pnl).toLocaleString()}
                                                </td>
                                                <td className="p-4 text-center">
                                                    <div className="flex gap-2 justify-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleTrade(h.symbol, 'BUY', 5)}
                                                            className="text-xs bg-market-green/20 text-market-green px-2.5 py-1 rounded hover:bg-market-green/40 cursor-pointer"
                                                        >
                                                            +5 BUY
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleTrade(h.symbol, 'SELL', Math.min(5, h.qty))}
                                                            className="text-xs bg-market-red/20 text-market-red px-2.5 py-1 rounded hover:bg-market-red/40 cursor-pointer"
                                                        >
                                                            -5 SELL
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    )}
                </div>
            </GlassCard>
        </div>
    );
};
