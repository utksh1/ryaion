import { apiRequest, isApiConfigured } from '../lib/apiClient';

export interface LocalUser {
    id: string;
    email: string;
    username: string;
    role: 'trader' | 'demo';
    createdAt: string;
    updatedAt: string;
}

export interface AuthSession {
    token: string;
    sessionId: string;
    userId: string;
    user: LocalUser;
    createdAt: string;
    expiresAt: string;
}

export interface SignUpInput {
    username: string;
    email: string;
    password: string;
}

export interface SignInInput {
    email: string;
    password: string;
}

export interface AuthDeviceSession {
    id: string;
    createdAt: string;
    lastUsedAt: string | null;
    expiresAt: string;
    userAgent: string | null;
    ipAddress: string | null;
    current: boolean;
}

export interface AuthResult {
    user: LocalUser;
    session: AuthSession;
}

type AuthListener = (session: AuthSession | null) => void;

const SESSION_STORAGE_KEY = 'ryaion.auth.session.v2';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readStoredSession(): AuthSession | null {
    if (typeof localStorage === 'undefined') return null;
    try {
        const raw = localStorage.getItem(SESSION_STORAGE_KEY);
        if (!raw) return null;
        const session = JSON.parse(raw) as AuthSession;
        if (!session?.token || !session?.user?.id || !session?.expiresAt) return null;
        if (Date.now() >= new Date(session.expiresAt).getTime()) return null;
        return session;
    } catch {
        return null;
    }
}

function writeStoredSession(session: AuthSession | null): void {
    if (typeof localStorage === 'undefined') return;
    if (!session) {
        localStorage.removeItem(SESSION_STORAGE_KEY);
        return;
    }
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

class LocalAuthController {
    private listeners = new Set<AuthListener>();
    private storageBound = false;

    private ensureStorageSync(): void {
        if (this.storageBound || typeof window === 'undefined') return;
        this.storageBound = true;
        window.addEventListener('storage', (event) => {
            if (event.key === SESSION_STORAGE_KEY) this.notify(this.getSession());
        });
    }

    private notify(session: AuthSession | null): void {
        for (const listener of this.listeners) listener(session);
    }

    private persistSession(session: AuthSession | null): AuthSession | null {
        writeStoredSession(session);
        this.notify(session);
        return session;
    }

    private requireApi(): void {
        if (!isApiConfigured) {
            throw new Error('Backend API URL is required for authentication. Configure VITE_API_URL.');
        }
    }

    getSession(): AuthSession | null {
        this.ensureStorageSync();
        if (typeof localStorage !== 'undefined') {
            localStorage.removeItem('ryaion.auth.users.v1');
            localStorage.removeItem('ryaion.auth.session.v1');
        }
        return readStoredSession();
    }

    getCurrentUser(): LocalUser | null {
        return this.getSession()?.user ?? null;
    }

    subscribe(listener: AuthListener): () => void {
        this.ensureStorageSync();
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    async refreshSession(): Promise<AuthSession | null> {
        const current = this.getSession();
        if (!current) return null;
        if (!isApiConfigured) {
            this.persistSession(null);
            return null;
        }

        try {
            const result = await apiRequest<AuthResult>('/api/auth/refresh', {
                method: 'POST',
                token: current.token,
            });
            return this.persistSession(result.session);
        } catch (error) {
            const latest = this.getSession();
            if (latest?.token !== current.token) return latest;

            const status = (error as { status?: number })?.status;
            if (status === 401 || status === 403) {
                this.persistSession(null);
                return null;
            }

            return current;
        }
    }

    async signUp(input: SignUpInput): Promise<AuthResult> {
        this.requireApi();
        const email = input.email.trim().toLowerCase();
        const username = (input.username || email.split('@')[0] || 'Trader').trim();
        const password = input.password;

        if (!EMAIL_REGEX.test(email)) throw new Error('Please enter a valid email address.');
        if (username.length < 2) throw new Error('Username must be at least 2 characters.');
        if (password.length < 8) throw new Error('Password must be at least 8 characters.');

        const result = await apiRequest<AuthResult>('/api/auth/signup', {
            method: 'POST',
            body: { username, email, password },
        });
        this.persistSession(result.session);
        return result;
    }

    async signIn(input: SignInInput): Promise<AuthResult> {
        this.requireApi();
        const email = input.email.trim().toLowerCase();
        if (!EMAIL_REGEX.test(email)) throw new Error('Please enter a valid email address.');
        if (!input.password) throw new Error('Password is required.');

        const result = await apiRequest<AuthResult>('/api/auth/login', {
            method: 'POST',
            body: { email, password: input.password },
        });
        this.persistSession(result.session);
        return result;
    }

    async signInDemo(): Promise<AuthResult> {
        this.requireApi();
        const result = await apiRequest<AuthResult>('/api/auth/demo', { method: 'POST' });
        this.persistSession(result.session);
        return result;
    }

    async signOut(): Promise<void> {
        const current = this.getSession();
        try {
            if (current && isApiConfigured) {
                await apiRequest('/api/auth/logout', {
                    method: 'POST',
                    token: current.token,
                });
            }
        } finally {
            this.persistSession(null);
        }
    }

    async updateProfile(updates: { username: string }): Promise<LocalUser> {
        const current = this.getSession();
        if (!current) throw new Error('You must be signed in to update your profile.');

        const username = updates.username.trim();
        if (username.length < 2) throw new Error('Username must be at least 2 characters.');

        const result = await apiRequest<{ user: LocalUser }>('/api/auth/profile', {
            method: 'PATCH',
            body: { username },
            token: current.token,
        });
        this.persistSession({ ...current, user: result.user });
        return result.user;
    }

    async changePassword(currentPassword: string, newPassword: string): Promise<void> {
        const current = this.getSession();
        if (!current) throw new Error('You must be signed in to change your password.');
        if (current.user.role === 'demo') throw new Error('Demo account password cannot be changed.');
        if (newPassword.length < 8) throw new Error('New password must be at least 8 characters.');

        await apiRequest('/api/auth/password', {
            method: 'POST',
            body: { currentPassword, newPassword },
            token: current.token,
        });
    }

    async getSessions(): Promise<AuthDeviceSession[]> {
        const current = this.getSession();
        if (!current) throw new Error('You must be signed in to view sessions.');
        const result = await apiRequest<{ sessions: AuthDeviceSession[] }>('/api/auth/sessions', {
            token: current.token,
        });
        return result.sessions;
    }

    async revokeSession(sessionId: string): Promise<void> {
        const current = this.getSession();
        if (!current) throw new Error('You must be signed in to manage sessions.');
        await apiRequest('/api/auth/sessions/' + encodeURIComponent(sessionId), {
            method: 'DELETE',
            token: current.token,
        });
        if (sessionId === current.sessionId) this.persistSession(null);
    }

    async revokeOtherSessions(): Promise<{ revokedCount: number }> {
        const current = this.getSession();
        if (!current) throw new Error('You must be signed in to manage sessions.');
        return apiRequest<{ success: boolean; revokedCount: number }>(
            '/api/auth/sessions/revoke-others',
            { method: 'POST', token: current.token }
        );
    }
}

export const authController = new LocalAuthController();
