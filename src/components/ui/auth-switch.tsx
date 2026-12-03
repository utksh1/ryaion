import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Lock, User, Mail, Loader2, CheckCircle2, ArrowLeft, AlertCircle, Sparkles, ShieldCheck } from "lucide-react";
import { useAuth } from "../../context/authContext";

interface AuthSwitchProps {
    onSuccess?: () => void;
    onBackToDashboard?: () => void;
}

export const AuthSwitch = ({ onSuccess, onBackToDashboard }: AuthSwitchProps) => {
    const { signIn, signUp, signInDemo, isLoading } = useAuth();
    const [isLogin, setIsLogin] = useState(true);
    const [isSuccess, setIsSuccess] = useState(false);
    const [isDesktop, setIsDesktop] = useState(() =>
        typeof window !== 'undefined' ? window.innerWidth >= 768 : true
    );

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [username, setUsername] = useState("");
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        const mq = window.matchMedia('(min-width: 768px)');
        const onChange = () => setIsDesktop(mq.matches);
        onChange();
        mq.addEventListener('change', onChange);
        return () => {
            mq.removeEventListener('change', onChange);
            if (redirectTimerRef.current) {
                clearTimeout(redirectTimerRef.current);
            }
        };
    }, []);

    const toggleAuth = () => {
        if (isLoading || isSuccess) return;
        setIsLogin(!isLogin);
        setErrorMsg(null);
    };

    const completeSuccess = () => {
        setIsSuccess(true);
        redirectTimerRef.current = setTimeout(() => {
            onSuccess?.();
            setIsSuccess(false);
        }, 1200);
    };

    const handleAuth = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg(null);
        try {
            if (isLogin) {
                await signIn({ email, password });
            } else {
                await signUp({ username, email, password });
            }
            completeSuccess();
        } catch (error: unknown) {
            setErrorMsg(error instanceof Error ? error.message : "Authentication failed");
        }
    };

    const handleDemoAuth = async () => {
        if (isLoading || isSuccess) return;
        setErrorMsg(null);
        try {
            await signInDemo();
            completeSuccess();
        } catch (error: unknown) {
            setErrorMsg(error instanceof Error ? error.message : "Demo login failed");
        }
    };

    return (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm flex items-center justify-center overflow-y-auto font-plus-jakarta antialiased p-4">
            {/* Return to Dashboard Button */}
            <button
                type="button"
                onClick={onBackToDashboard}
                className="fixed top-6 left-6 md:top-8 md:left-8 z-[210] flex items-center gap-2 text-white/50 hover:text-white transition-colors group px-4 py-2 rounded-full border border-white/10 hover:border-white/20 bg-black/40 hover:bg-white/5 cursor-pointer"
            >
                <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
                <span className="text-xs font-bold tracking-widest uppercase">Return to Matrix</span>
            </button>

            {/* Success Overlay */}
            <AnimatePresence>
                {isSuccess && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[200] bg-black/90 backdrop-blur-2xl flex flex-col items-center justify-center p-8 text-center"
                    >
                        <motion.div
                            initial={{ scale: 0.5, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ type: "spring", stiffness: 200, damping: 20 }}
                        >
                            <CheckCircle2 className="w-24 h-24 text-market-green mb-6 filter drop-shadow-[0_0_15px_rgba(0,255,194,0.5)]" />
                        </motion.div>
                        <h2 className="text-4xl font-bricolage font-bold text-white mb-2 uppercase italic tracking-tighter">
                            {isLogin ? "Session Active" : "Identity Created"}
                        </h2>
                        <p className="text-gray-400 font-medium">Entering the Grid...</p>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Main Auth Container - Extreme Glassmorphism */}
            <div className={`relative w-full max-w-[1100px] h-auto min-h-[620px] md:h-[650px] flex flex-col md:flex-row overflow-hidden rounded-[36px] md:rounded-[48px] border border-white/10 bg-white/[0.03] backdrop-blur-[40px] shadow-[0_40px_100px_rgba(0,0,0,0.6)] transition-all duration-700 my-12 md:my-0 ${isSuccess ? 'blur-md grayscale scale-95' : ''}`}>

                {/* Visual Area - Pure Glass */}
                <motion.div
                    animate={{
                        x: isDesktop ? (isLogin ? "0%" : "122.25%") : "0%",
                    }}
                    transition={{ duration: 0.9, ease: [0.4, 0, 0.2, 1] }}
                    className="relative w-full md:w-[45%] min-h-[180px] md:h-full bg-white/[0.02] z-30 overflow-hidden order-first border-b md:border-b-0 md:border-r border-white/5"
                >
                    <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.05)_0%,transparent_70%)] pointer-events-none" />

                    <div className="relative h-full flex flex-col items-center justify-center p-8 md:p-12 text-center">
                        <AnimatePresence mode="wait">
                            <motion.div
                                key={isLogin ? "login-msg" : "signup-msg"}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                transition={{ duration: 0.4 }}
                                className="flex flex-col items-center"
                            >
                                <div className="w-14 h-14 md:w-16 md:h-16 rounded-3xl bg-white/5 border border-white/10 flex items-center justify-center mb-5 md:mb-8 shadow-inner">
                                    {isLogin ? <User className="w-7 h-7 md:w-8 md:h-8 text-white/50" /> : <Lock className="w-7 h-7 md:w-8 md:h-8 text-white/50" />}
                                </div>
                                <h3 className="text-3xl md:text-4xl font-bold mb-3 md:mb-6 italic uppercase tracking-tighter font-bricolage leading-tight text-white drop-shadow-sm">
                                    {isLogin ? "Access Portal" : "Network Entry"}
                                </h3>
                                <p className="text-xs md:text-sm mb-6 md:mb-12 font-medium text-white/40 leading-relaxed max-w-[280px]">
                                    {isLogin
                                        ? "Declare your credentials to access the encrypted market analytics grid."
                                        : "Initialize your node in the decentralized surveillance network."}
                                </p>
                                <button
                                    type="button"
                                    onClick={toggleAuth}
                                    className="hidden md:inline-flex px-12 py-4 bg-white/10 hover:bg-white/20 border border-white/20 hover:border-white rounded-2xl uppercase font-bold text-xs tracking-[0.2em] transition-all active:scale-95 text-white cursor-pointer"
                                >
                                    {isLogin ? "Join Network" : "Identify Self"}
                                </button>
                            </motion.div>
                        </AnimatePresence>
                    </div>

                    <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                </motion.div>

                {/* Form Area */}
                <motion.div
                    animate={{
                        x: isDesktop ? (isLogin ? "0%" : "-81.8%") : "0%",
                    }}
                    transition={{ duration: 0.9, ease: [0.4, 0, 0.2, 1] }}
                    className="flex-1 relative h-full flex items-center justify-center p-6 md:p-8 z-20"
                >
                    <div className="w-full max-w-[360px]">
                        <AnimatePresence mode="wait">
                            {isLogin ? (
                                <motion.div
                                    key="login-form"
                                    initial={{ opacity: 0, x: 20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: -20 }}
                                    className="flex flex-col items-center"
                                >
                                    <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.25em] text-lavender mb-2">
                                        <ShieldCheck className="w-3.5 h-3.5" />
                                        <span>Controller Auth</span>
                                    </div>
                                    <h2 className="text-[36px] md:text-[42px] font-bold text-white mb-7 tracking-tighter uppercase italic font-bricolage text-center">Identity</h2>

                                    {errorMsg && (
                                        <div className="w-full flex items-center gap-2 text-red-400 bg-red-500/10 border border-red-500/20 px-4 py-3 rounded-2xl mb-6 text-sm">
                                            <AlertCircle className="w-4 h-4 shrink-0" />
                                            <span>{errorMsg}</span>
                                        </div>
                                    )}

                                    <form className="w-full space-y-4 mb-8" onSubmit={handleAuth}>
                                        <div className="w-full bg-white/5 border border-white/5 rounded-2xl px-6 py-4 flex items-center transition-all focus-within:bg-white/[0.08] focus-within:border-white/20">
                                            <Mail className="w-5 h-5 text-gray-500 mr-4" />
                                            <input
                                                disabled={isLoading}
                                                required
                                                type="email"
                                                autoComplete="email"
                                                placeholder="Email Address"
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                className="bg-transparent border-none outline-none w-full text-white placeholder:text-gray-600 font-medium text-base"
                                            />
                                        </div>

                                        <div className="w-full bg-white/5 border border-white/5 rounded-2xl px-6 py-4 flex items-center transition-all focus-within:bg-white/[0.08] focus-within:border-white/20">
                                            <Lock className="w-5 h-5 text-gray-500 mr-4" />
                                            <input
                                                disabled={isLoading}
                                                required
                                                type="password"
                                                autoComplete="current-password"
                                                placeholder="Password"
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                className="bg-transparent border-none outline-none w-full text-white placeholder:text-gray-600 font-medium text-base"
                                            />
                                        </div>

                                        <button
                                            disabled={isLoading}
                                            type="submit"
                                            className="w-full bg-white text-black hover:bg-gray-100 rounded-2xl py-4 md:py-5 uppercase font-black text-sm transition-all shadow-[0_20px_40px_rgba(255,255,255,0.1)] active:scale-95 tracking-[0.2em] flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                                        >
                                            {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Verify Access"}
                                        </button>
                                    </form>

                                    <div className="w-full flex items-center gap-4 mb-5">
                                        <div className="h-[1px] flex-1 bg-white/5" />
                                        <span className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">Instant Node</span>
                                        <div className="h-[1px] flex-1 bg-white/5" />
                                    </div>

                                    <button
                                        type="button"
                                        disabled={isLoading}
                                        onClick={handleDemoAuth}
                                        className="w-full py-3.5 bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 hover:border-lavender/50 rounded-2xl flex items-center justify-center gap-2.5 text-xs font-bold uppercase tracking-[0.2em] text-white/80 hover:text-white transition-all active:scale-95 cursor-pointer"
                                    >
                                        <Sparkles className="w-4 h-4 text-lavender" />
                                        <span>Demo Trader Access</span>
                                    </button>
                                </motion.div>
                            ) : (
                                <motion.div
                                    key="signup-form"
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: 20 }}
                                    className="flex flex-col items-center"
                                >
                                    <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.25em] text-lavender mb-2">
                                        <ShieldCheck className="w-3.5 h-3.5" />
                                        <span>Controller Auth</span>
                                    </div>
                                    <h2 className="text-[36px] md:text-[42px] font-bold text-white mb-7 tracking-tighter uppercase italic font-bricolage text-center">Presence</h2>

                                    {errorMsg && (
                                        <div className="w-full flex items-center gap-2 text-red-400 bg-red-500/10 border border-red-500/20 px-4 py-3 rounded-2xl mb-6 text-sm">
                                            <AlertCircle className="w-4 h-4 shrink-0" />
                                            <span>{errorMsg}</span>
                                        </div>
                                    )}

                                    <form className="w-full space-y-4 mb-6" onSubmit={handleAuth}>
                                        <div className="w-full bg-white/5 border border-white/5 rounded-2xl px-6 py-4 flex items-center transition-all focus-within:bg-white/[0.08] focus-within:border-white/20">
                                            <User className="w-5 h-5 text-gray-500 mr-4" />
                                            <input
                                                disabled={isLoading}
                                                required
                                                minLength={2}
                                                type="text"
                                                autoComplete="username"
                                                placeholder="Node Username"
                                                value={username}
                                                onChange={(e) => setUsername(e.target.value)}
                                                className="bg-transparent border-none outline-none w-full text-white placeholder:text-gray-600 font-medium text-base"
                                            />
                                        </div>

                                        <div className="w-full bg-white/5 border border-white/5 rounded-2xl px-6 py-4 flex items-center transition-all focus-within:bg-white/[0.08] focus-within:border-white/20">
                                            <Mail className="w-5 h-5 text-gray-500 mr-4" />
                                            <input
                                                disabled={isLoading}
                                                required
                                                type="email"
                                                autoComplete="email"
                                                placeholder="Email Registry"
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                className="bg-transparent border-none outline-none w-full text-white placeholder:text-gray-600 font-medium text-base"
                                            />
                                        </div>

                                        <div className="w-full bg-white/5 border border-white/5 rounded-2xl px-6 py-4 flex items-center transition-all focus-within:bg-white/[0.08] focus-within:border-white/20">
                                            <Lock className="w-5 h-5 text-gray-500 mr-4" />
                                            <input
                                                disabled={isLoading}
                                                required
                                                minLength={8}
                                                type="password"
                                                autoComplete="new-password"
                                                placeholder="Access Cipher (min 8)"
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                className="bg-transparent border-none outline-none w-full text-white placeholder:text-gray-600 font-medium text-base"
                                            />
                                        </div>

                                        <button
                                            disabled={isLoading}
                                            type="submit"
                                            className="w-full bg-white text-black hover:bg-gray-100 rounded-2xl py-4 md:py-5 uppercase font-black text-sm transition-all shadow-[0_20px_40px_rgba(255,255,255,0.1)] active:scale-95 tracking-[0.2em] flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                                        >
                                            {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Establish Node"}
                                        </button>
                                    </form>

                                    <button
                                        type="button"
                                        disabled={isLoading}
                                        onClick={handleDemoAuth}
                                        className="w-full py-3 bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 hover:border-lavender/50 rounded-2xl flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-white/70 hover:text-white transition-all cursor-pointer"
                                    >
                                        <Sparkles className="w-4 h-4 text-lavender" />
                                        <span>Demo Trader Access</span>
                                    </button>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </motion.div>

                {/* Background Animation Layers */}
                <div className="absolute top-0 right-0 w-full h-full pointer-events-none opacity-20">
                    <div className="absolute top-[-20%] right-[-10%] w-[60%] h-[80%] rounded-full bg-white/10 blur-[120px]" />
                    <div className="absolute bottom-[-20%] left-[-10%] w-[40%] h-[60%] rounded-full bg-white/5 blur-[100px]" />
                </div>
            </div>

            {/* Mobile Switch Link */}
            <div className="fixed bottom-6 left-0 right-0 flex justify-center md:hidden pointer-events-none z-40">
                <button
                    type="button"
                    onClick={toggleAuth}
                    className="pointer-events-auto px-8 py-3.5 bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl text-[10px] font-black tracking-[0.3em] uppercase text-white shadow-2xl cursor-pointer"
                >
                    {isLogin ? "Join Network" : "Identify Self"}
                </button>
            </div>
        </div>
    );
};
