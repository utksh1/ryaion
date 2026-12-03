import { apiRequest, isApiConfigured } from '../lib/apiClient';

export interface LocalUser {
    id: string;
    email: string;
    username: string;
    role: 'trader' | 'demo';
    createdAt: string;
    updatedAt: string;
}

interface StoredUserRecord extends LocalUser {
    passwordHash: string;
    salt: string;
}

export interface AuthSession {
    token: string;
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

export interface AuthResult {
    user: LocalUser;
    session: AuthSession;
}

type AuthListener = (session: AuthSession | null) => void;

const USERS_STORAGE_KEY = 'ryaion.auth.users.v1';
const SESSION_STORAGE_KEY = 'ryaion.auth.session.v1';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function createId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `usr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function generateSalt(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
}

async function hashPassword(password: string, salt: string): Promise<string> {
    const payload = `${salt}:${password}:ryaion-local-auth-v1`;

    if (typeof crypto !== 'undefined' && crypto.subtle) {
        const encoded = new TextEncoder().encode(payload);
        let digest = await crypto.subtle.digest('SHA-256', encoded);
        for (let i = 0; i < 1000; i++) {
            digest = await crypto.subtle.digest('SHA-256', digest);
        }
        return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    }

    let hash = 2166136261;
    for (let i = 0; i < payload.length; i++) {
        hash ^= payload.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return `fnv_${(hash >>> 0).toString(16)}`;
}

function safeEqual(a: string, b: string): boolean {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
        diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
}

function toPublicUser(record: StoredUserRecord): LocalUser {
    return {
        id: record.id,
        email: record.email,
        username: record.username,
        role: record.role,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
    };
}

function readUsers(): StoredUserRecord[] {
    if (typeof localStorage === 'undefined') return [];
    try {
        const raw = localStorage.getItem(USERS_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function writeUsers(users: StoredUserRecord[]): void {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
}

function readStoredSession(): AuthSession | null {
    if (typeof localStorage === 'undefined') return null;
    try {
        const raw = localStorage.getItem(SESSION_STORAGE_KEY);
        if (!raw) return null;
        const session = JSON.parse(raw) as AuthSession;
        if (!session?.token || !session?.user?.id || !session?.expiresAt) {
            localStorage.removeItem(SESSION_STORAGE_KEY);
            return null;
        }
        if (Date.now() >= new Date(session.expiresAt).getTime()) {
            localStorage.removeItem(SESSION_STORAGE_KEY);
            return null;
        }
        return session;
    } catch {
        localStorage.removeItem(SESSION_STORAGE_KEY);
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
            if (event.key === SESSION_STORAGE_KEY) {
                this.notify(this.getSession());
            }
        });
    }

    private notify(session: AuthSession | null): void {
        for (const listener of this.listeners) {
            listener(session);
        }
    }

    private persistSession(session: AuthSession): AuthSession {
        writeStoredSession(session);
        this.notify(session);
        return session;
    }

    private createLocalSession(user: LocalUser): AuthSession {
        const now = Date.now();
        const session: AuthSession = {
            token: `${generateSalt()}.${createId()}`,
            userId: user.id,
            user,
            createdAt: new Date(now).toISOString(),
            expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
        };
        return this.persistSession(session);
    }

    getSession(): AuthSession | null {
        this.ensureStorageSync();
        return readStoredSession();
    }

    getCurrentUser(): LocalUser | null {
        return this.getSession()?.user ?? null;
    }

    subscribe(listener: AuthListener): () => void {
        this.ensureStorageSync();
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    async refreshSession(): Promise<AuthSession | null> {
        const current = this.getSession();
        if (!current || !isApiConfigured) return current;

        try {
            const { user } = await apiRequest<{ user: LocalUser }>('/api/auth/me', {
                token: current.token,
            });
            return this.persistSession({ ...current, user });
        } catch {
            writeStoredSession(null);
            this.notify(null);
            return null;
        }
    }

    async signUp(input: SignUpInput): Promise<AuthResult> {
        const email = input.email.trim().toLowerCase();
        const username = (input.username || email.split('@')[0] || 'Trader').trim();
        const password = input.password;

        if (!EMAIL_REGEX.test(email)) {
            throw new Error('Please enter a valid email address.');
        }
        if (username.length < 2) {
            throw new Error('Username must be at least 2 characters.');
        }
        if (password.length < 6) {
            throw new Error('Password must be at least 6 characters.');
        }

        if (isApiConfigured) {
            const result = await apiRequest<AuthResult>('/api/auth/signup', {
                method: 'POST',
                body: { username, email, password },
            });
            this.persistSession(result.session);
            return result;
        }

        const users = readUsers();
        if (users.some((u) => u.email === email)) {
            throw new Error('An account with this email already exists.');
        }

        const now = new Date().toISOString();
        const salt = generateSalt();
        const passwordHash = await hashPassword(password, salt);

        const newRecord: StoredUserRecord = {
            id: createId(),
            email,
            username,
            role: 'trader',
            salt,
            passwordHash,
            createdAt: now,
            updatedAt: now,
        };

        writeUsers([...users, newRecord]);
        const user = toPublicUser(newRecord);
        const session = this.createLocalSession(user);
        return { user, session };
    }

    async signIn(input: SignInInput): Promise<AuthResult> {
        const email = input.email.trim().toLowerCase();
        const password = input.password;

        if (!EMAIL_REGEX.test(email)) {
            throw new Error('Please enter a valid email address.');
        }
        if (!password) {
            throw new Error('Password is required.');
        }

        if (isApiConfigured) {
            const result = await apiRequest<AuthResult>('/api/auth/login', {
                method: 'POST',
                body: { email, password },
            });
            this.persistSession(result.session);
            return result;
        }

        const users = readUsers();
        const record = users.find((u) => u.email === email);
        if (!record) {
            throw new Error('Invalid email or password.');
        }

        const candidateHash = await hashPassword(password, record.salt);
        if (!safeEqual(candidateHash, record.passwordHash)) {
            throw new Error('Invalid email or password.');
        }

        const user = toPublicUser(record);
        const session = this.createLocalSession(user);
        return { user, session };
    }

    async signInDemo(): Promise<AuthResult> {
        if (isApiConfigured) {
            const result = await apiRequest<AuthResult>('/api/auth/demo', {
                method: 'POST',
            });
            this.persistSession(result.session);
            return result;
        }

        const demoEmail = 'demo@ryaion.local';
        const users = readUsers();
        let record = users.find((u) => u.email === demoEmail);

        if (!record) {
            const now = new Date().toISOString();
            const salt = generateSalt();
            const passwordHash = await hashPassword('demo-trader-local', salt);
            record = {
                id: 'demo-trader-001',
                email: demoEmail,
                username: 'AlphaTrader',
                role: 'demo',
                salt,
                passwordHash,
                createdAt: now,
                updatedAt: now,
            };
            writeUsers([...users, record]);
        }

        const user = toPublicUser(record);
        const session = this.createLocalSession(user);
        return { user, session };
    }

    async signOut(): Promise<void> {
        writeStoredSession(null);
        this.notify(null);
    }

    async updateProfile(updates: { username: string }): Promise<LocalUser> {
        const session = this.getSession();
        if (!session) {
            throw new Error('You must be signed in to update your profile.');
        }

        const username = updates.username.trim();
        if (username.length < 2) {
            throw new Error('Username must be at least 2 characters.');
        }

        if (isApiConfigured) {
            const { user } = await apiRequest<{ user: LocalUser }>('/api/auth/profile', {
                method: 'PATCH',
                body: { username },
                token: session.token,
            });
            this.persistSession({ ...session, user });
            return user;
        }

        const users = readUsers();
        const idx = users.findIndex((u) => u.id === session.userId);
        if (idx === -1) {
            throw new Error('User account not found.');
        }

        const updatedRecord: StoredUserRecord = {
            ...users[idx],
            username,
            updatedAt: new Date().toISOString(),
        };
        users[idx] = updatedRecord;
        writeUsers(users);

        const publicUser = toPublicUser(updatedRecord);
        this.persistSession({ ...session, user: publicUser });
        return publicUser;
    }

    async changePassword(currentPassword: string, newPassword: string): Promise<void> {
        const session = this.getSession();
        if (!session) {
            throw new Error('You must be signed in to change your password.');
        }
        if (session.user.role === 'demo') {
            throw new Error('Demo account password cannot be changed.');
        }
        if (newPassword.length < 6) {
            throw new Error('New password must be at least 6 characters.');
        }

        if (isApiConfigured) {
            await apiRequest('/api/auth/password', {
                method: 'POST',
                body: { currentPassword, newPassword },
                token: session.token,
            });
            return;
        }

        const users = readUsers();
        const idx = users.findIndex((u) => u.id === session.userId);
        if (idx === -1) {
            throw new Error('User account not found.');
        }

        const record = users[idx];
        const currentHash = await hashPassword(currentPassword, record.salt);
        if (!safeEqual(currentHash, record.passwordHash)) {
            throw new Error('Current password is incorrect.');
        }

        const nextSalt = generateSalt();
        const nextHash = await hashPassword(newPassword, nextSalt);
        users[idx] = {
            ...record,
            salt: nextSalt,
            passwordHash: nextHash,
            updatedAt: new Date().toISOString(),
        };
        writeUsers(users);
    }
}

export const authController = new LocalAuthController();
