import { useEffect, useMemo, useRef, useState } from "react";
import { GlassCard } from "../ui/GlassCard";
import { CyberButton } from "../ui/CyberButton";
import { Swords, Trophy, Zap } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "../../lib/utils";
import { useMarketData } from "../../context/marketDataContext";
import type { LiveStockData } from "../../services/marketDataService";

interface Fighter {
    symbol: string;
    aura: number;
    stats: {
        price: string;
        pe: number;
        growth: string;
        growthNum: number;
    };
}

function toFighter(stock: LiveStockData | undefined, fallback: Fighter): Fighter {
    if (!stock) return fallback;
    const aura = Math.round(Math.min(100, Math.max(15, 50 + stock.changePercent * 14)));
    return {
        symbol: stock.symbol,
        aura,
        stats: {
            price: `₹${stock.price.toLocaleString()}`,
            pe: stock.pe,
            growth: `${stock.changePercent >= 0 ? '+' : ''}${stock.changePercent.toFixed(2)}%`,
            growthNum: stock.changePercent,
        },
    };
}

const FALLBACK_1: Fighter = {
    symbol: "ZOMATO",
    aura: 95,
    stats: { price: "₹185.5", pe: 120, growth: "+2.48%", growthNum: 2.48 },
};

const FALLBACK_2: Fighter = {
    symbol: "PAYTM",
    aura: 30,
    stats: { price: "₹420.15", pe: -15, growth: "-2.28%", growthNum: -2.28 },
};

export const BattleArena = () => {
    const { stocks } = useMarketData();
    const [symbol1, setSymbol1] = useState("ZOMATO");
    const [symbol2, setSymbol2] = useState("PAYTM");
    const [battleState, setBattleState] = useState<'IDLE' | 'FIGHTING' | 'FINISHED'>('IDLE');
    const [winner, setWinner] = useState<string | null>(null);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, []);

    const fighter1 = useMemo(
        () => toFighter(stocks.find((s) => s.symbol === symbol1), FALLBACK_1),
        [stocks, symbol1]
    );

    const fighter2 = useMemo(
        () => toFighter(stocks.find((s) => s.symbol === symbol2), FALLBACK_2),
        [stocks, symbol2]
    );

    const startBattle = () => {
        if (timerRef.current) clearTimeout(timerRef.current);
        setBattleState('FIGHTING');
        timerRef.current = setTimeout(() => {
            setBattleState('FINISHED');
            setWinner(fighter1.aura >= fighter2.aura ? fighter1.symbol : fighter2.symbol);
        }, 2000);
    };

    const resetArena = () => {
        if (timerRef.current) clearTimeout(timerRef.current);
        setBattleState('IDLE');
        setWinner(null);
    };

    return (
        <div className="h-full flex flex-col items-center justify-center relative p-4 md:p-8">
            <h2 className="text-3xl md:text-4xl font-bricolage font-bold mb-6 flex items-center gap-4 text-center">
                <Swords size={40} className="text-sangria-red" />
                BATTLE ARENA
                <Swords size={40} className="text-sangria-red scale-x-[-1]" />
            </h2>

            {stocks.length > 1 && (
                <div className="flex flex-wrap items-center justify-center gap-4 mb-8">
                    <select
                        disabled={battleState === 'FIGHTING'}
                        value={symbol1}
                        onChange={(e) => {
                            setSymbol1(e.target.value);
                            resetArena();
                        }}
                        className="bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-sm font-mono text-white focus:outline-none focus:border-lavender"
                    >
                        {stocks.map((s) => (
                            <option key={s.symbol} value={s.symbol} className="bg-[#0a0a12]">
                                {s.symbol}
                            </option>
                        ))}
                    </select>
                    <span className="text-xs font-mono text-gray-500">VS</span>
                    <select
                        disabled={battleState === 'FIGHTING'}
                        value={symbol2}
                        onChange={(e) => {
                            setSymbol2(e.target.value);
                            resetArena();
                        }}
                        className="bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-sm font-mono text-white focus:outline-none focus:border-lavender"
                    >
                        {stocks.map((s) => (
                            <option key={s.symbol} value={s.symbol} className="bg-[#0a0a12]">
                                {s.symbol}
                            </option>
                        ))}
                    </select>
                </div>
            )}

            <div className="flex flex-col md:flex-row items-center justify-center gap-8 md:gap-12 w-full max-w-5xl">
                <FighterCard fighter={fighter1} isWinner={winner === fighter1.symbol} state={battleState} />

                <div className="flex flex-col items-center z-10">
                    {battleState === 'IDLE' && (
                        <div className="w-20 h-20 rounded-full bg-white/5 border-2 border-white/20 flex items-center justify-center text-2xl font-bold font-bricolage italic">
                            VS
                        </div>
                    )}

                    {battleState === 'FIGHTING' && (
                        <div className="w-20 h-20 rounded-full flex items-center justify-center">
                            <Zap size={44} className="text-yellow-400 animate-spin" />
                        </div>
                    )}

                    {battleState === 'FINISHED' && (
                        <motion.div initial={{ scale: 0 }} animate={{ scale: 1.3 }} className="text-market-green font-bold text-lg flex flex-col items-center gap-1">
                            <Trophy size={44} />
                            <span className="text-xs font-mono">{winner} WINS</span>
                        </motion.div>
                    )}
                </div>

                <FighterCard fighter={fighter2} isWinner={winner === fighter2.symbol} state={battleState} reversed />
            </div>

            <div className="mt-10">
                {battleState === 'IDLE' && (
                    <CyberButton glow onClick={startBattle} className="text-lg px-10 py-5">
                        INITIATE CLASH
                    </CyberButton>
                )}
                {battleState === 'FINISHED' && (
                    <CyberButton variant="secondary" onClick={resetArena}>
                        RESET ARENA
                    </CyberButton>
                )}
            </div>
        </div>
    );
};

const FighterCard = ({
    fighter,
    isWinner,
    state,
    reversed = false,
}: {
    fighter: Fighter;
    isWinner: boolean;
    state: string;
    reversed?: boolean;
}) => {
    const growthBarWidth = Math.min(100, Math.max(12, Math.abs(fighter.stats.growthNum) * 20));
    const peBarWidth = Math.min(100, Math.max(10, Math.abs(fighter.stats.pe)));

    return (
        <GlassCard
            className={cn(
                "w-full max-w-xs h-96 p-6 flex flex-col justify-between border-2 transition-all duration-500",
                state === 'FINISHED' && isWinner
                    ? "border-market-green bg-market-green/10 shadow-[0_0_50px_rgba(0,255,194,0.3)] md:scale-105"
                    : "border-white/10",
                state === 'FINISHED' && !isWinner ? "opacity-50 grayscale scale-95" : "",
                reversed ? "items-end text-right" : "items-start text-left"
            )}
        >
            <div>
                <h3 className="text-3xl font-bricolage font-bold">{fighter.symbol}</h3>
                <div className="text-sm text-gray-400 mt-1 font-mono">{fighter.stats.price}</div>
            </div>

            <div className="w-full flex-1 flex flex-col justify-center gap-4 py-4">
                <div className="space-y-1 w-full">
                    <div className="flex justify-between text-xs text-gray-500">
                        <span>CHANGE</span>
                        <span className={fighter.stats.growthNum >= 0 ? "text-market-green" : "text-market-red"}>
                            {fighter.stats.growth}
                        </span>
                    </div>
                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                        <div className="h-full bg-white/50" style={{ width: `${growthBarWidth}%` }} />
                    </div>
                </div>

                <div className="space-y-1 w-full">
                    <div className="flex justify-between text-xs text-gray-500">
                        <span>P/E RATIO</span>
                        <span>{fighter.stats.pe}</span>
                    </div>
                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                        <div className="h-full bg-white/30" style={{ width: `${peBarWidth}%` }} />
                    </div>
                </div>
            </div>

            <div className="w-full">
                <div className="text-xs text-center text-gray-500 mb-2">AURA LEVEL</div>
                <div className="h-6 w-full bg-black/50 rounded overflow-hidden relative">
                    <motion.div
                        className={cn("h-full", isWinner || state !== 'FINISHED' ? "bg-sangria-red" : "bg-gray-600")}
                        initial={{ width: 0 }}
                        animate={{ width: `${fighter.aura}%` }}
                        transition={{ duration: 0.8 }}
                    />
                </div>
                <div className="text-center font-bold mt-1">{fighter.aura}/100</div>
            </div>
        </GlassCard>
    );
};
