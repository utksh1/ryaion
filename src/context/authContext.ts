import { createContext, useContext } from 'react';
import type {
    AuthDeviceSession,
    AuthResult,
    AuthSession,
    LocalUser,
    SignInInput,
    SignUpInput,
} from '../controllers/authController';

export interface AuthContextValue {
    user: LocalUser | null;
    session: AuthSession | null;
    isLoggedIn: boolean;
    isLoading: boolean;
    signIn: (input: SignInInput) => Promise<AuthResult>;
    signUp: (input: SignUpInput) => Promise<AuthResult>;
    signInDemo: () => Promise<AuthResult>;
    signOut: () => Promise<void>;
    updateProfile: (updates: { username: string }) => Promise<LocalUser>;
    changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
    getSessions: () => Promise<AuthDeviceSession[]>;
    revokeSession: (sessionId: string) => Promise<void>;
    revokeOtherSessions: () => Promise<{ revokedCount: number }>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
    const ctx = useContext(AuthContext);
    if (!ctx) {
        throw new Error('useAuth must be used inside an AuthProvider.');
    }
    return ctx;
}
