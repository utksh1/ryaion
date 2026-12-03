import { motion, AnimatePresence } from "framer-motion";
import { GlassCard } from "../ui/GlassCard";
import { User, Bell, Shield, Palette, Zap, Globe, Smartphone, Edit3, Save, X, Loader2, CheckCircle2, RotateCcw, Database, RefreshCw, Lock, AlertCircle } from "lucide-react";
import { useCallback, useEffect, useState, type ComponentType } from "react";
import { useAuth } from "../../context/authContext";
import type { AuthDeviceSession } from "../../controllers/authController";
import { useMarketData } from "../../context/marketDataContext";
import { portfolioController } from "../../controllers/portfolioController";

const PREFS_STORAGE_KEY = 'ryaion.settings.prefs.v1';

interface NodePrefs {
    full_name: string;
    risk_profile: string;
    trading_style: string;
    market_focus: string;
    reducedMotion: boolean;
    adaptiveDensity: boolean;
    highContrast: boolean;
    volatilityAlerts: boolean;
    securityAlerts: boolean;
}

function loadPrefs(defaultName: string): NodePrefs {
    if (typeof localStorage !== 'undefined') {
        try {
            const raw = localStorage.getItem(PREFS_STORAGE_KEY);
            if (raw) {
                return { ...defaultPrefs(defaultName), ...JSON.parse(raw) };
            }
        } catch {
            // ignore storage errors
        }
    }
    return defaultPrefs(defaultName);
}

function defaultPrefs(defaultName: string): NodePrefs {
    return {
        full_name: defaultName,
        risk_profile: "moderate",
        trading_style: "swing",
        market_focus: "NSE",
        reducedMotion: false,
        adaptiveDensity: true,
        highContrast: false,
        volatilityAlerts: true,
        securityAlerts: true,
    };
}

export const SettingsView = () => {
    const { user, session, updateProfile, changePassword, signOut, getSessions, revokeSession, revokeOtherSessions } = useAuth();
    const { source, refreshIntervalMs, setRefreshIntervalMs, refresh, lastUpdated } = useMarketData();

    const [prefs, setPrefs] = useState<NodePrefs>(() => loadPrefs(user?.username ?? "Alpha Node"));
    const [username, setUsername] = useState(user?.username ?? "");
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [saveSuccess, setSaveSuccess] = useState(false);
    const [profileError, setProfileError] = useState<string | null>(null);

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [passwordMsg, setPasswordMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
    const [vaultResetDone, setVaultResetDone] = useState(false);
    const [sessions, setSessions] = useState<AuthDeviceSession[]>([]);
    const [sessionsLoading, setSessionsLoading] = useState(false);
    const [sessionsError, setSessionsError] = useState<string | null>(null);

    const loadSessions = useCallback(async () => {
        setSessionsLoading(true);
        setSessionsError(null);
        try {
            setSessions(await getSessions());
        } catch (err: unknown) {
            setSessionsError(err instanceof Error ? err.message : "Unable to load active sessions.");
        } finally {
            setSessionsLoading(false);
        }
    }, [getSessions]);

    useEffect(() => {
        if (user && user.role !== 'demo') {
            void loadSessions();
        } else {
            setSessions([]);
            setSessionsError(null);
        }
    }, [user?.id, user?.role, loadSessions]);

    const persistPrefs = (next: NodePrefs) => {
        setPrefs(next);
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
        }
    };

    const togglePref = (key: keyof Pick<NodePrefs, 'reducedMotion' | 'adaptiveDensity' | 'highContrast' | 'volatilityAlerts' | 'securityAlerts'>) => {
        persistPrefs({ ...prefs, [key]: !prefs[key] });
    };

    const handleSaveProfile = async () => {
        setIsSaving(true);
        setProfileError(null);
        try {
            if (user && username.trim()) {
                await updateProfile({ username: username.trim() });
            }
            persistPrefs(prefs);
            setSaveSuccess(true);
            setTimeout(() => {
                setSaveSuccess(false);
                setIsEditing(false);
            }, 1200);
        } catch (err: unknown) {
            setProfileError(err instanceof Error ? err.message : "Failed to save profile.");
        } finally {
            setIsSaving(false);
        }
    };

    const handlePasswordUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        setPasswordMsg(null);
        try {
            await changePassword(currentPassword, newPassword);
            setCurrentPassword("");
            setNewPassword("");
            setPasswordMsg({ type: 'ok', text: 'Password updated successfully.' });
        } catch (err: unknown) {
            setPasswordMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed to update password.' });
        }
    };

    const handleRevokeSession = async (sessionId: string) => {
        try {
            await revokeSession(sessionId);
            if (sessions.find((item) => item.id === sessionId)?.current) {
                setSessions([]);
            } else {
                await loadSessions();
            }
        } catch (err: unknown) {
            setSessionsError(err instanceof Error ? err.message : "Unable to revoke session.");
        }
    };

    const handleRevokeOtherSessions = async () => {
        try {
            await revokeOtherSessions();
            await loadSessions();
        } catch (err: unknown) {
            setSessionsError(err instanceof Error ? err.message : "Unable to revoke other sessions.");
        }
    };

    const handleResetVault = async () => {
        await portfolioController.resetPortfolioAsync(user?.id, session?.token);
        setVaultResetDone(true);
        setTimeout(() => setVaultResetDone(false), 2000);
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col gap-8 max-w-5xl mx-auto text-white h-full pb-20 mt-4"
        >
            {/* Profile Section */}
            <GlassCard className="p-8 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-96 h-96 bg-lavender/10 blur-[100px] rounded-full pointer-events-none -mt-48 -mr-48 group-hover:bg-lavender/20 transition-all duration-700" />

                <div className="flex flex-col md:flex-row items-center gap-8 relative z-10">
                    <div className="w-28 h-28 rounded-3xl bg-gradient-to-br from-lavender/30 to-dusty-rose/30 border border-white/10 flex items-center justify-center shadow-2xl overflow-hidden shrink-0">
                        <User className="w-12 h-12 text-white/60" />
                    </div>

                    <div className="flex-1 text-center md:text-left w-full">
                        <AnimatePresence mode="wait">
                            {!isEditing ? (
                                <motion.div
                                    key="view"
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: 10 }}
                                >
                                    <h2 className="text-3xl md:text-4xl font-bricolage font-bold uppercase tracking-tighter italic">
                                        {prefs.full_name || "Alpha Node"}{" "}
                                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-lavender to-dusty-rose text-2xl md:text-3xl">
                                            @{user?.username || "guest"}
                                        </span>
                                    </h2>
                                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 mt-3">
                                        <span className="px-3 py-1 bg-market-green/10 border border-market-green/20 text-market-green text-[10px] font-black rounded-lg uppercase tracking-[0.2em]">
                                            {user ? 'ACTIVE OPERATOR' : 'GUEST NODE'}
                                        </span>
                                        <span className="text-sm font-medium text-white/40 font-mono tracking-wider">
                                            {user?.email || 'Not signed in'}
                                        </span>
                                    </div>
                                    <div className="flex flex-wrap gap-2 mt-4 justify-center md:justify-start">
                                        <div className="px-3 py-1 bg-white/5 rounded-md border border-white/10 text-[9px] font-bold uppercase text-gray-400 tracking-wider">
                                            Risk: {prefs.risk_profile}
                                        </div>
                                        <div className="px-3 py-1 bg-white/5 rounded-md border border-white/10 text-[9px] font-bold uppercase text-gray-400 tracking-wider">
                                            Style: {prefs.trading_style}
                                        </div>
                                        <div className="px-3 py-1 bg-white/5 rounded-md border border-white/10 text-[9px] font-bold uppercase text-gray-400 tracking-wider">
                                            Market: {prefs.market_focus}
                                        </div>
                                    </div>
                                </motion.div>
                            ) : (
                                <motion.div
                                    key="edit"
                                    initial={{ opacity: 0, x: 10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: -10 }}
                                    className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full"
                                >
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-lavender uppercase tracking-widest ml-1">Legal Name</label>
                                        <input
                                            value={prefs.full_name}
                                            onChange={(e) => setPrefs({ ...prefs, full_name: e.target.value })}
                                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 outline-none focus:border-lavender/50 transition-all font-medium text-sm text-white"
                                            placeholder="Enter your full name"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-lavender uppercase tracking-widest ml-1">Grid Alias</label>
                                        <input
                                            value={username}
                                            onChange={(e) => setUsername(e.target.value)}
                                            disabled={!user}
                                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 outline-none focus:border-lavender/50 transition-all font-medium text-sm text-white disabled:opacity-50"
                                            placeholder="Choose a unique username"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-lavender uppercase tracking-widest ml-1">Risk Tolerance</label>
                                        <select
                                            value={prefs.risk_profile}
                                            onChange={(e) => setPrefs({ ...prefs, risk_profile: e.target.value })}
                                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 outline-none focus:border-lavender/50 transition-all font-medium text-sm text-white cursor-pointer"
                                        >
                                            <option value="conservative" className="bg-[#050508]">Conservative / Capital Preservation</option>
                                            <option value="moderate" className="bg-[#050508]">Moderate / Balanced Growth</option>
                                            <option value="aggressive" className="bg-[#050508]">Aggressive / High Volatility</option>
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-lavender uppercase tracking-widest ml-1">Execution Style</label>
                                        <select
                                            value={prefs.trading_style}
                                            onChange={(e) => setPrefs({ ...prefs, trading_style: e.target.value })}
                                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 outline-none focus:border-lavender/50 transition-all font-medium text-sm text-white cursor-pointer"
                                        >
                                            <option value="day" className="bg-[#050508]">Day Trading / Scalping</option>
                                            <option value="swing" className="bg-[#050508]">Swing Trading / Multi-day</option>
                                            <option value="position" className="bg-[#050508]">Position / Long-term Investor</option>
                                        </select>
                                    </div>
                                    <div className="space-y-1 md:col-span-2">
                                        <label className="text-[10px] font-black text-lavender uppercase tracking-widest ml-1">Primary Market Focus</label>
                                        <select
                                            value={prefs.market_focus}
                                            onChange={(e) => setPrefs({ ...prefs, market_focus: e.target.value })}
                                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 outline-none focus:border-lavender/50 transition-all font-medium text-sm text-white cursor-pointer"
                                        >
                                            <option value="NSE" className="bg-[#050508]">NSE - National Stock Exchange (India)</option>
                                            <option value="BSE" className="bg-[#050508]">BSE - Bombay Stock Exchange (India)</option>
                                            <option value="NASDAQ" className="bg-[#050508]">NASDAQ / NYSE (Global/US)</option>
                                            <option value="CRYPTO" className="bg-[#050508]">Digital Assets / Crypto Market</option>
                                        </select>
                                    </div>
                                    {profileError && (
                                        <div className="md:col-span-2 text-xs text-market-red flex items-center gap-1.5">
                                            <AlertCircle size={14} />
                                            <span>{profileError}</span>
                                        </div>
                                    )}
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    <div className="flex flex-row md:flex-col gap-3 shrink-0">
                        {!isEditing ? (
                            <button
                                type="button"
                                onClick={() => setIsEditing(true)}
                                className="px-6 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl flex items-center gap-2 transition-all active:scale-95 group cursor-pointer"
                            >
                                <Edit3 className="w-4 h-4 group-hover:text-lavender transition-colors" />
                                <span className="text-xs font-bold uppercase tracking-widest">Edit Node</span>
                            </button>
                        ) : (
                            <>
                                <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() => void handleSaveProfile()}
                                    className="px-6 py-3 bg-lavender text-white rounded-2xl flex items-center gap-2 transition-all active:scale-95 hover:shadow-[0_0_20px_rgba(105,104,166,0.4)] disabled:opacity-50 cursor-pointer"
                                >
                                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : saveSuccess ? <CheckCircle2 className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                                    <span className="text-xs font-bold uppercase tracking-widest">{saveSuccess ? "Stored" : "Sync Data"}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsEditing(false)}
                                    className="px-6 py-3 bg-market-red/10 text-market-red border border-market-red/20 rounded-2xl flex items-center gap-2 transition-all hover:bg-market-red/20 active:scale-95 cursor-pointer"
                                >
                                    <X className="w-4 h-4" />
                                    <span className="text-xs font-bold uppercase tracking-widest">Abort</span>
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </GlassCard>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Appearance */}
                <GlassCard className="p-8">
                    <h3 className="text-lg font-bricolage font-bold mb-6 flex items-center gap-3 tracking-wider italic">
                        <Palette className="w-5 h-5 text-dusty-rose" />
                        INTERFACE PREFERENCES
                    </h3>
                    <div className="space-y-4">
                        <SettingRow
                            icon={Zap}
                            title="Reduced Motion"
                            desc="Disable heavy animations"
                            active={prefs.reducedMotion}
                            onToggle={() => togglePref('reducedMotion')}
                        />
                        <SettingRow
                            icon={Smartphone}
                            title="Adaptive Density"
                            desc="Optimize for current viewport"
                            active={prefs.adaptiveDensity}
                            onToggle={() => togglePref('adaptiveDensity')}
                        />
                        <SettingRow
                            icon={Palette}
                            title="High Contrast"
                            desc="Enhance visual borders"
                            active={prefs.highContrast}
                            onToggle={() => togglePref('highContrast')}
                        />
                    </div>
                </GlassCard>

                {/* Notifications & Security */}
                <GlassCard className="p-8">
                    <h3 className="text-lg font-bricolage font-bold mb-6 flex items-center gap-3 tracking-wider italic">
                        <Bell className="w-5 h-5 text-lavender" />
                        NEURAL ALERTS & SECURITY
                    </h3>
                    <div className="space-y-4 mb-6">
                        <SettingRow
                            icon={Globe}
                            title="Market Volatility"
                            desc="Alert on >5% moves"
                            active={prefs.volatilityAlerts}
                            onToggle={() => togglePref('volatilityAlerts')}
                        />
                        <SettingRow
                            icon={Shield}
                            title="Security Events"
                            desc="Login attempts & API usage"
                            active={prefs.securityAlerts}
                            onToggle={() => togglePref('securityAlerts')}
                        />
                    </div>

                    {user && user.role !== 'demo' && (
                        <form onSubmit={(e) => void handlePasswordUpdate(e)} className="pt-4 border-t border-white/5 space-y-3">
                            <div className="text-xs font-mono text-gray-400 flex items-center gap-2">
                                <Lock size={13} className="text-lavender" />
                                CHANGE PASSWORD
                            </div>
                            <input
                                type="password"
                                required
                                placeholder="Current password"
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-lavender/50"
                            />
                            <div className="flex gap-2">
                                <input
                                    type="password"
                                    required
                                    minLength={8}
                                    placeholder="New password (min 8)"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-lavender/50"
                                />
                                <button
                                    type="submit"
                                    className="px-4 py-2 bg-lavender/20 hover:bg-lavender/30 border border-lavender/40 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer"
                                >
                                    Update
                                </button>
                            </div>
                            {passwordMsg && (
                                <p className={`text-xs ${passwordMsg.type === 'ok' ? 'text-market-green' : 'text-market-red'}`}>
                                    {passwordMsg.text}
                                </p>
                            )}
                        </form>
                    )}
                </GlassCard>
            </div>

            {user && user.role !== 'demo' && (
                <GlassCard className="p-8">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                        <div>
                            <h3 className="text-lg font-bricolage font-bold flex items-center gap-3 italic">
                                <Smartphone className="w-5 h-5 text-lavender" />
                                ACTIVE SESSIONS
                            </h3>
                            <p className="text-xs text-gray-400 mt-1">Manage devices currently signed in to your account</p>
                        </div>
                        <div className="flex gap-2">
                            <button type="button" onClick={() => void loadSessions()} disabled={sessionsLoading}
                                className="px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-xs font-bold uppercase tracking-wider disabled:opacity-50">
                                {sessionsLoading ? "Loading..." : "Refresh"}
                            </button>
                            <button type="button" onClick={() => void handleRevokeOtherSessions()}
                                disabled={sessionsLoading || sessions.filter((item) => !item.current).length === 0}
                                className="px-4 py-2 bg-market-red/10 border border-market-red/20 text-market-red rounded-xl text-xs font-bold uppercase tracking-wider disabled:opacity-40">
                                Sign out other devices
                            </button>
                        </div>
                    </div>
                    {sessionsError && <p className="text-xs text-market-red mb-3">{sessionsError}</p>}
                    {sessions.length === 0 && !sessionsLoading ? (
                        <p className="text-sm text-gray-500">No active sessions found.</p>
                    ) : (
                        <div className="space-y-3">
                            {sessions.map((item) => (
                                <div key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-white/[0.03] border border-white/5">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <p className="text-sm font-bold text-gray-200 truncate">{item.userAgent || "Unknown device"}</p>
                                            {item.current && <span className="text-[9px] px-2 py-1 rounded-md bg-market-green/10 text-market-green border border-market-green/20">THIS DEVICE</span>}
                                        </div>
                                        <p className="text-[10px] text-gray-500 mt-1">
                                            {item.ipAddress || "IP unavailable"} · Last active {item.lastUsedAt ? new Date(item.lastUsedAt).toLocaleString() : "Not yet recorded"}
                                        </p>
                                        <p className="text-[10px] text-gray-600 mt-1">Created {new Date(item.createdAt).toLocaleString()} · Expires {new Date(item.expiresAt).toLocaleDateString()}</p>
                                    </div>
                                    <button type="button" onClick={() => void handleRevokeSession(item.id)}
                                        className="self-start sm:self-center px-3 py-2 rounded-lg border border-market-red/20 text-market-red text-[10px] font-bold uppercase tracking-wider">
                                        {item.current ? "Sign out" : "Revoke"}
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </GlassCard>
            )}

            {/* Data Feed & Polling */}
            <GlassCard className="p-8">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
                    <div>
                        <h3 className="text-lg font-bricolage font-bold flex items-center gap-3 italic">
                            <Database className="w-5 h-5 text-lavender" />
                            DATA FEED & POLLING
                        </h3>
                        <p className="text-xs font-mono text-gray-400 mt-1">
                            SOURCE: <span className="text-white">{source === 'render' ? 'RENDER POSTGRES API' : source === 'supabase' ? 'SUPABASE LIVE DB' : 'LOCAL SIMULATED FEED'}</span>
                            {lastUpdated ? ` • LAST SYNC: ${new Date(lastUpdated).toLocaleTimeString('en-IN')}` : ''}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => void refresh()}
                        className="px-5 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-bold uppercase tracking-widest flex items-center gap-2 cursor-pointer"
                    >
                        <RefreshCw className="w-4 h-4" />
                        Sync Now
                    </button>
                </div>

                <div className="flex flex-wrap gap-2">
                    {[
                        { label: '10s (Fast)', value: 10_000 },
                        { label: '30s (Default)', value: 30_000 },
                        { label: '60s (Relaxed)', value: 60_000 },
                        { label: 'Paused', value: 0 },
                    ].map((opt) => (
                        <button
                            key={opt.value}
                            type="button"
                            onClick={() => setRefreshIntervalMs(opt.value)}
                            className={`px-4 py-2 rounded-xl text-xs font-mono border transition-colors cursor-pointer ${
                                refreshIntervalMs === opt.value
                                    ? 'bg-lavender/20 border-lavender text-white'
                                    : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                            }`}
                        >
                            {opt.label}
                        </button>
                    ))}
                </div>
            </GlassCard>

            {/* Vault Reset / Session Termination */}
            <GlassCard className="p-8 border-market-red/20 bg-market-red/[0.02]">
                <h3 className="text-lg font-bricolage font-bold mb-6 text-market-red flex items-center gap-3 italic">
                    <Shield className="w-5 h-5" />
                    SESSION & VAULT CONTROLS
                </h3>
                <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                    <div className="text-center md:text-left">
                        <p className="text-sm font-bold text-gray-200">Reset Simulated Vault or End Session</p>
                        <p className="text-xs text-gray-500 mt-1 max-w-lg">
                            Restore starter positions and ₹10,00,000 cash balance, or terminate your active session.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <button
                            type="button"
                            onClick={() => void handleResetVault()}
                            className="px-6 py-3.5 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-2xl text-xs font-black uppercase tracking-[0.2em] transition-all active:scale-95 flex items-center gap-2 cursor-pointer"
                        >
                            <RotateCcw className="w-4 h-4" />
                            {vaultResetDone ? 'VAULT RESET' : 'RESET VAULT'}
                        </button>
                        {user && (
                            <button
                                type="button"
                                onClick={() => void signOut()}
                                className="px-6 py-3.5 bg-market-red/10 hover:bg-market-red border border-market-red/20 text-market-red hover:text-white rounded-2xl text-xs font-black uppercase tracking-[0.2em] transition-all active:scale-95 cursor-pointer"
                            >
                                LOG OUT
                            </button>
                        )}
                    </div>
                </div>
            </GlassCard>
        </motion.div>
    );
};

const Toggle = ({ active, onClick }: { active?: boolean; onClick: () => void }) => (
    <button
        type="button"
        onClick={onClick}
        className={`w-10 h-5 rounded-full relative cursor-pointer transition-all duration-300 ${
            active ? 'bg-lavender shadow-[0_0_10px_rgba(105,104,166,0.5)]' : 'bg-white/10'
        }`}
    >
        <div className={`absolute top-0.5 bottom-0.5 w-4 h-4 bg-white rounded-full transition-all duration-300 ${active ? 'left-5' : 'left-0.5'}`} />
    </button>
);

const SettingRow = ({
    icon: Icon,
    title,
    desc,
    active,
    onToggle,
}: {
    icon: ComponentType<{ className?: string }>;
    title: string;
    desc: string;
    active: boolean;
    onToggle: () => void;
}) => (
    <div className="flex items-center justify-between p-4 bg-white/[0.02] rounded-xl border border-white/5 hover:border-white/10 transition-all group">
        <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Icon className="w-5 h-5 text-gray-400 group-hover:text-lavender transition-colors" />
            </div>
            <div>
                <h4 className="font-bold text-sm tracking-wide text-gray-200">{title}</h4>
                <p className="text-[10px] text-gray-500 uppercase tracking-wider">{desc}</p>
            </div>
        </div>
        <Toggle active={active} onClick={onToggle} />
    </div>
);
