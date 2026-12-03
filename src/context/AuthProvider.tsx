import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
    authController,
    type AuthSession,
    type SignInInput,
    type SignUpInput,
} from '../controllers/authController';
import { AuthContext } from './authContext';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [session, setSession] = useState<AuthSession | null>(() => authController.getSession());
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        let active = true;
        const unsubscribe = authController.subscribe((nextSession) => {
            if (active) setSession(nextSession);
        });

        void authController.refreshSession().finally(() => {
            if (active) setIsLoading(false);
        });

        return () => {
            active = false;
            unsubscribe();
        };
    }, []);

    const signIn = useCallback(async (input: SignInInput) => {
        setIsLoading(true);
        try {
            return await authController.signIn(input);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const signUp = useCallback(async (input: SignUpInput) => {
        setIsLoading(true);
        try {
            return await authController.signUp(input);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const signInDemo = useCallback(async () => {
        setIsLoading(true);
        try {
            return await authController.signInDemo();
        } finally {
            setIsLoading(false);
        }
    }, []);

    const signOut = useCallback(async () => {
        setIsLoading(true);
        try {
            await authController.signOut();
        } finally {
            setIsLoading(false);
        }
    }, []);

    const updateProfile = useCallback(async (updates: { username: string }) => {
        return authController.updateProfile(updates);
    }, []);

    const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
        return authController.changePassword(currentPassword, newPassword);
    }, []);

    const getSessions = useCallback(() => authController.getSessions(), []);
    const revokeSession = useCallback((sessionId: string) => authController.revokeSession(sessionId), []);
    const revokeOtherSessions = useCallback(() => authController.revokeOtherSessions(), []);

    return (
        <AuthContext.Provider
            value={{
                user: session?.user ?? null,
                session,
                isLoggedIn: Boolean(session?.user),
                isLoading,
                signIn,
                signUp,
                signInDemo,
                signOut,
                updateProfile,
                changePassword,
                getSessions,
                revokeSession,
                revokeOtherSessions,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};
