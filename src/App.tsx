import { useState } from "react";
import { AppLayout } from "./components/layout/AppLayout";
import { GlassCard } from "./components/ui/GlassCard";
import { CyberButton } from "./components/ui/CyberButton";
import { NeuralGrid } from "./components/matrix/NeuralGrid";
import { HypeMeter } from "./components/matrix/HypeMeter";
import { OracleView } from "./components/oracle/OracleView";
import { BattleArena } from "./components/arena/BattleArena";
import { PortfolioVault } from "./components/vault/PortfolioVault";
import { AskRya } from "./components/askrya/AskRya";
import { AuthSwitch } from "./components/ui/auth-switch";
import { SettingsView } from "./components/settings/SettingsView";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "./context/authContext";
import { useMarketData } from "./context/marketDataContext";

function App() {
    const [activeTab, setActiveTab] = useState("matrix");
    const [oracleSymbol, setOracleSymbol] = useState<string | null>(null);
    const [gridFilter, setGridFilter] = useState<'all' | 'gainers' | 'losers'>('all');
    const { user } = useAuth();
    const { stocks, gainers, losers, loading } = useMarketData();

    const handleNavigate = (tab: string) => {
        if (tab === 'oracle') {
            setOracleSymbol('');
        } else {
            setActiveTab(tab);
        }
    };

    const oracleHighlights = [...stocks]
        .sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent))
        .slice(0, 3);

    return (
        <AppLayout activeTab={activeTab} onNavigate={handleNavigate}>
            <AskRya />

            {oracleSymbol !== null && (
                <OracleView
                    initialSymbol={oracleSymbol}
                    onClose={() => setOracleSymbol(null)}
                />
            )}

            <AnimatePresence mode="wait">
                {activeTab === 'matrix' && (
                    <motion.div
                        key="matrix"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        className="grid grid-cols-1 md:grid-cols-12 gap-6 h-full text-white"
                    >
                        {/* Left Col - Market Matrix */}
                        <div className="md:col-span-8 flex flex-col gap-6">
                            <GlassCard className="relative h-[160px] md:h-[180px] overflow-hidden flex items-center justify-center border-white/5 shadow-lg bg-white/[0.01] backdrop-blur-2xl">
                                <div className="relative z-10 text-center px-4">
                                    <motion.div
                                        initial={{ opacity: 0, scale: 0.99 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        transition={{ duration: 0.8, ease: "easeOut" }}
                                    >
                                        <h2 className="text-2xl md:text-[36px] font-bricolage font-black uppercase tracking-tighter italic text-white mb-1.5 leading-none">
                                            Market <span className="text-transparent bg-clip-text bg-gradient-to-r from-lavender via-white/70 to-dusty-rose">Surveillance</span>
                                        </h2>
                                        <div className="flex items-center justify-center gap-3 text-[8px] md:text-[9px] font-bold tracking-[0.4em] text-white/25 uppercase">
                                            <span className="flex items-center gap-1.5">Pulse Monitor <span className="w-1 h-1 bg-lavender rounded-full opacity-50" /></span>
                                            <span className="flex items-center gap-1.5">Neural Analysis <span className="w-1 h-1 bg-dusty-rose rounded-full opacity-50" /></span>
                                            <span className="flex items-center gap-1.5">Alpha Node</span>
                                        </div>
                                    </motion.div>
                                </div>
                            </GlassCard>

                            <div className="flex flex-col gap-4">
                                <div className="flex flex-wrap justify-between items-center gap-2 px-2">
                                    <h2 className="text-xl font-bold font-bricolage text-white tracking-widest uppercase opacity-60 flex items-center gap-2">
                                        <span className="text-lavender">///</span> SENSORY GRID
                                    </h2>
                                    <div className="flex gap-1.5">
                                        {(['all', 'gainers', 'losers'] as const).map((mode) => (
                                            <button
                                                key={mode}
                                                type="button"
                                                onClick={() => setGridFilter(mode)}
                                                className={`px-3 py-1 rounded-full text-[10px] font-mono uppercase border transition-colors cursor-pointer ${
                                                    gridFilter === mode
                                                        ? 'bg-lavender/20 border-lavender text-white'
                                                        : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                                                }`}
                                            >
                                                {mode}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <NeuralGrid filter={gridFilter} onSelectStock={(sym) => setOracleSymbol(sym)} />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <GlassCard className="p-6 min-h-[200px]">
                                    <h3 className="text-lg font-bold mb-4 text-market-green flex items-center gap-2">
                                        <span className="text-xs tracking-widest bg-market-green/10 px-2 py-0.5 rounded">TOP GAINERS</span>
                                    </h3>
                                    <div className="space-y-3">
                                        {!loading && gainers.length > 0 ? (
                                            gainers.map((stock) => (
                                                <div
                                                    key={stock.symbol}
                                                    onClick={() => setOracleSymbol(stock.symbol)}
                                                    className="flex justify-between items-center border-b border-white/5 pb-2 last:border-0 last:pb-0 cursor-pointer hover:bg-white/5 rounded px-1 transition-colors"
                                                >
                                                    <div>
                                                        <div className="font-bold text-sm tracking-wider">{stock.symbol}</div>
                                                        <div className="text-[10px] text-gray-500">{stock.name}</div>
                                                    </div>
                                                    <div className="text-right">
                                                        <div className="font-mono text-market-green font-bold text-sm">
                                                            {stock.changePercent >= 0 ? '+' : ''}
                                                            {stock.changePercent.toFixed(2)}%
                                                        </div>
                                                        <div className="text-[10px] text-gray-400">₹{stock.price.toLocaleString()}</div>
                                                    </div>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="text-xs text-gray-500 italic py-4 text-center">Loading market data...</div>
                                        )}
                                    </div>
                                </GlassCard>

                                <GlassCard className="p-6 min-h-[200px]">
                                    <h3 className="text-lg font-bold mb-4 text-market-red flex items-center gap-2">
                                        <span className="text-xs tracking-widest bg-market-red/10 px-2 py-0.5 rounded">TOP LOSERS</span>
                                    </h3>
                                    <div className="space-y-3">
                                        {!loading && losers.length > 0 ? (
                                            losers.map((stock) => (
                                                <div
                                                    key={stock.symbol}
                                                    onClick={() => setOracleSymbol(stock.symbol)}
                                                    className="flex justify-between items-center border-b border-white/5 pb-2 last:border-0 last:pb-0 cursor-pointer hover:bg-white/5 rounded px-1 transition-colors"
                                                >
                                                    <div>
                                                        <div className="font-bold text-sm tracking-wider">{stock.symbol}</div>
                                                        <div className="text-[10px] text-gray-500">{stock.name}</div>
                                                    </div>
                                                    <div className="text-right">
                                                        <div className="font-mono text-market-red font-bold text-sm">
                                                            {stock.changePercent.toFixed(2)}%
                                                        </div>
                                                        <div className="text-[10px] text-gray-400">₹{stock.price.toLocaleString()}</div>
                                                    </div>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="text-xs text-gray-500 italic py-4 text-center">Loading market data...</div>
                                        )}
                                    </div>
                                </GlassCard>
                            </div>
                        </div>

                        {/* Right Col - Intelligence & Hype */}
                        <div className="md:col-span-4 flex flex-col gap-6">
                            <HypeMeter />

                            <GlassCard className="p-6 flex-1 min-h-[400px] bg-gradient-to-b from-white/5 to-black/40 border-lavender/20">
                                <h3 className="text-xl font-bricolage mb-4 flex items-center gap-2">
                                    <span className="w-2 h-2 bg-market-green rounded-full animate-ping" />
                                    AI ORACLE
                                </h3>
                                <div className="space-y-4">
                                    {oracleHighlights.map((stock) => {
                                        const bullish = stock.changePercent >= 0;
                                        return (
                                            <div
                                                key={stock.symbol}
                                                onClick={() => setOracleSymbol(stock.symbol)}
                                                className="p-4 rounded-xl bg-black/40 border border-white/5 text-sm hover:border-lavender/50 transition-colors cursor-pointer group"
                                            >
                                                <div className="flex justify-between mb-2">
                                                    <span className="font-bold tracking-wider">{stock.symbol}</span>
                                                    <span
                                                        className={`text-xs font-bold border px-2 py-0.5 rounded ${
                                                            bullish
                                                                ? 'text-market-green border-market-green/20 bg-market-green/5'
                                                                : 'text-market-red border-market-red/20 bg-market-red/5'
                                                        }`}
                                                    >
                                                        {bullish ? 'BULLISH' : 'BEARISH'}
                                                    </span>
                                                </div>
                                                <p className="text-gray-400 text-xs group-hover:text-gray-300">
                                                    ₹{stock.price.toLocaleString()} ({bullish ? '+' : ''}
                                                    {stock.changePercent.toFixed(2)}%) — click to decode signal.
                                                </p>
                                            </div>
                                        );
                                    })}
                                </div>
                                <div className="mt-6">
                                    <CyberButton glow className="w-full" onClick={() => setOracleSymbol('')}>
                                        Ask Oracle
                                    </CyberButton>
                                </div>
                            </GlassCard>
                        </div>
                    </motion.div>
                )}

                {activeTab === 'arena' && (
                    <motion.div
                        key="arena"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 1.05 }}
                        className="h-full"
                    >
                        <BattleArena />
                    </motion.div>
                )}

                {activeTab === 'vault' && (
                    <motion.div
                        key="vault"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="h-full"
                    >
                        <PortfolioVault key={user?.id ?? 'guest'} />
                    </motion.div>
                )}

                {activeTab === 'settings' && (
                    <motion.div
                        key="settings"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="h-full"
                    >
                        <SettingsView onBack={() => setActiveTab('matrix')} />
                    </motion.div>
                )}

                {activeTab === 'login' && (
                    <motion.div
                        key="login"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 1.1 }}
                        className="h-full flex items-center justify-center"
                    >
                        <AuthSwitch
                            onSuccess={() => handleNavigate('matrix')}
                            onBackToDashboard={() => setActiveTab('matrix')}
                        />
                    </motion.div>
                )}
            </AnimatePresence>
        </AppLayout>
    );
}

export default App;
