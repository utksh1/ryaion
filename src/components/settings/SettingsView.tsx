import { useState } from "react";
import { GlassCard } from "../ui/GlassCard";
import { CyberButton } from "../ui/CyberButton";
import { useAuth } from "../../context/authContext";
import { useMarketData } from "../../context/marketDataContext";
import { portfolioController } from "../../controllers/portfolioController";
import { User, Lock, RefreshCw, Database, CheckCircle2, AlertCircle, RotateCcw } from "lucide-react";

interface SettingsViewProps {
    onBack: () => void;
}

export const SettingsView = ({ onBack }: SettingsViewProps) => {
    const { user, session, updateProfile, changePassword, signOut } = useAuth();
    const { source, refreshIntervalMs, setRefreshIntervalMs, refresh, lastUpdated } = useMarketData();

    const [username, setUsername] = useState(user?.username ?? "");
    const [profileMessage, setProfileMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [passwordMessage, setPasswordMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

    const [portfolioResetDone, setPortfolioResetDone] = useState(false);

    const handleProfileSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setProfileMessage(null);
        try {
            await updateProfile({ username });
            setProfileMessage({ type: 'ok', text: 'Profile updated locally.' });
        } catch (err: unknown) {
            setProfileMessage({
                type: 'err',
                text: err instanceof Error ? err.message : 'Failed to update profile.',
            });
        }
    };

    const handlePasswordSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setPasswordMessage(null);
        try {
            await changePassword(currentPassword, newPassword);
            setCurrentPassword("");
            setNewPassword("");
            setPasswordMessage({ type: 'ok', text: 'Password updated successfully.' });
        } catch (err: unknown) {
            setPasswordMessage({
                type: 'err',
                text: err instanceof Error ? err.message : 'Failed to update password.',
            });
        }
    };

    const handleResetPortfolio = async () => {
        await portfolioController.resetPortfolioAsync(user?.id, session?.token);
        setPortfolioResetDone(true);
        setTimeout(() => setPortfolioResetDone(false), 2500);
    };

    return (
        <div className="max-w-4xl mx-auto w-full flex flex-col gap-6 pb-8">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bricolage font-bold text-white uppercase tracking-tight">System Settings</h2>
                    <p className="text-xs font-mono text-gray-400 mt-1">LOCAL AUTH CONTROLLER & FEED PREFERENCES</p>
                </div>
                <CyberButton variant="secondary" onClick={onBack}>
                    Back to Matrix
                </CyberButton>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Profile Card */}
                <GlassCard className="p-6">
                    <h3 className="text-lg font-bricolage font-bold mb-4 flex items-center gap-2">
                        <User className="w-5 h-5 text-lavender" />
                        Trader Identity
                    </h3>
                    {user ? (
                        <form onSubmit={handleProfileSave} className="space-y-4">
                            <div>
                                <label className="block text-xs font-mono text-gray-400 mb-1">EMAIL</label>
                                <input
                                    disabled
                                    value={user.email}
                                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-gray-400 cursor-not-allowed"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-mono text-gray-400 mb-1">USERNAME</label>
                                <input
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    minLength={2}
                                    required
                                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-lavender"
                                />
                            </div>
                            {profileMessage && (
                                <div className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg border ${profileMessage.type === 'ok' ? 'text-market-green bg-market-green/10 border-market-green/20' : 'text-market-red bg-market-red/10 border-market-red/20'}`}>
                                    {profileMessage.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                                    <span>{profileMessage.text}</span>
                                </div>
                            )}
                            <div className="flex gap-3 pt-2">
                                <CyberButton type="submit" glow>Save Identity</CyberButton>
                                <CyberButton
                                    type="button"
                                    variant="ghost"
                                    className="border border-white/10 text-market-red hover:text-market-red"
                                    onClick={() => {
                                        void signOut();
                                        onBack();
                                    }}
                                >
                                    Log Out
                                </CyberButton>
                            </div>
                        </form>
                    ) : (
                        <p className="text-sm text-gray-400">You are currently browsing as a guest. Sign in to manage your profile.</p>
                    )}
                </GlassCard>

                {/* Password Card */}
                <GlassCard className="p-6">
                    <h3 className="text-lg font-bricolage font-bold mb-4 flex items-center gap-2">
                        <Lock className="w-5 h-5 text-dusty-rose" />
                        Security Credentials
                    </h3>
                    {user && user.role !== 'demo' ? (
                        <form onSubmit={handlePasswordSave} className="space-y-4">
                            <div>
                                <label className="block text-xs font-mono text-gray-400 mb-1">CURRENT PASSWORD</label>
                                <input
                                    type="password"
                                    required
                                    value={currentPassword}
                                    onChange={(e) => setCurrentPassword(e.target.value)}
                                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-lavender"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-mono text-gray-400 mb-1">NEW PASSWORD</label>
                                <input
                                    type="password"
                                    required
                                    minLength={6}
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-lavender"
                                />
                            </div>
                            {passwordMessage && (
                                <div className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg border ${passwordMessage.type === 'ok' ? 'text-market-green bg-market-green/10 border-market-green/20' : 'text-market-red bg-market-red/10 border-market-red/20'}`}>
                                    {passwordMessage.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                                    <span>{passwordMessage.text}</span>
                                </div>
                            )}
                            <CyberButton type="submit" variant="secondary">Update Password</CyberButton>
                        </form>
                    ) : (
                        <p className="text-sm text-gray-400">
                            {user?.role === 'demo'
                                ? 'Password changes are disabled on the local Demo Trader account.'
                                : 'Sign in with a local account to manage password credentials.'}
                        </p>
                    )}
                </GlassCard>

                {/* Market Feed & Data Card */}
                <GlassCard className="p-6 md:col-span-2">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                        <div>
                            <h3 className="text-lg font-bricolage font-bold flex items-center gap-2">
                                <Database className="w-5 h-5 text-lavender" />
                                Market Feed & Vault Storage
                            </h3>
                            <p className="text-xs font-mono text-gray-400 mt-1">
                                SOURCE: <span className="text-white">{source === 'render' ? 'RENDER POSTGRES API' : source === 'supabase' ? 'SUPABASE LIVE DB' : 'LOCAL SIMULATED FEED'}</span>
                                {lastUpdated ? ` • LAST SYNC: ${new Date(lastUpdated).toLocaleTimeString('en-IN')}` : ''}
                            </p>
                        </div>
                        <div className="flex gap-3">
                            <CyberButton variant="secondary" onClick={() => void refresh()}>
                                <RefreshCw className="w-4 h-4" />
                                Sync Now
                            </CyberButton>
                            <CyberButton variant="ghost" className="border border-white/10" onClick={() => void handleResetPortfolio()}>
                                <RotateCcw className="w-4 h-4" />
                                {portfolioResetDone ? 'Vault Reset!' : 'Reset Demo Vault'}
                            </CyberButton>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-mono text-gray-400 mb-2">POLLING INTERVAL</label>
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
                                    className={`px-4 py-2 rounded-lg text-xs font-mono border transition-colors ${
                                        refreshIntervalMs === opt.value
                                            ? 'bg-lavender/20 border-lavender text-white'
                                            : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </GlassCard>
            </div>
        </div>
    );
};
