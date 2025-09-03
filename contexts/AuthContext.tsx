import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store'; // Still needed for mobile
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native'; // Needed for platform detection

interface User {
  id: string;
  username: string;
  email: string;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: (payload: { token: string; user: User; remember: boolean }) => Promise<void>;
  signOut: () => Promise<void>;
  restoreSession: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const TOKEN_KEY = '_xTkn';
const USER_KEY = '_user';

// --- START: Storage utility moved into AuthContext.tsx ---
interface AsyncStorage {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  deleteItem: (key: string) => Promise<void>;
}

const createSecureStoreAdapter = (): AsyncStorage => ({
  getItem: async (key: string) => {
    return await SecureStore.getItemAsync(key);
  },
  setItem: async (key: string, value: string) => {
    await SecureStore.setItemAsync(key, value);
  },
  deleteItem: async (key: string) => {
    await SecureStore.deleteItemAsync(key);
  },
});

const createLocalStorageAdapter = (): AsyncStorage => ({
  getItem: async (key: string) => {
    // Check if window is defined to avoid errors during SSR or non-browser environments
    if (typeof window !== 'undefined') {
      return localStorage.getItem(key);
    }
    return null; // Return null if localStorage is not available
  },
  setItem: async (key: string, value: string) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(key, value);
    }
  },
  deleteItem: async (key: string) => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(key);
    }
  },
});

// Determine which storage mechanism to use
const storage: AsyncStorage = Platform.OS === 'web'
  ? createLocalStorageAdapter()
  : createSecureStoreAdapter();
// --- END: Storage utility moved into AuthContext.tsx ---


export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearSession = useCallback(async () => {
    setUser(null);
    setToken(null);
    await Promise.all([
      storage.deleteItem(TOKEN_KEY),
      storage.deleteItem(USER_KEY),
    ]);
  }, []);

  const signIn = useCallback(async ({ token, user, remember }: { token: string; user: User; remember: boolean }) => {
    try {
      if (!token || !user?.id || !user?.email) {
        throw new Error('Invalid authentication payload');
      }

      setUser(user);
      setToken(token);

      if (remember) {
        await Promise.all([
          storage.setItem(TOKEN_KEY, token),
          storage.setItem(USER_KEY, JSON.stringify(user)),
        ]);
      }
    } catch (error) {
      console.error('Sign in failed:', error);
      throw error;
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await clearSession();
      router.replace('/(auth)/login');
    } catch (error) {
      console.error('Sign out failed:', error);
    }
  }, [clearSession, router]);

  const restoreSession = useCallback(async () => {
    try {
      setIsLoading(true);
      const [storedToken, storedUser] = await Promise.all([
        storage.getItem(TOKEN_KEY),
        storage.getItem(USER_KEY),
      ]);

      if (storedToken && storedUser) {
        try {
          const parsedUser = JSON.parse(storedUser);
          if (parsedUser?.id && parsedUser?.email) {
            setToken(storedToken);
            setUser(parsedUser);
            return true;
          }
        } catch (e) {
          console.warn('Failed to parse user data from storage', e);
        }
      }
      await clearSession();
      return false;
    } catch (error) {
      console.error('Session restore failed:', error);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    let isMounted = true;

    const initializeAuth = async () => {
      try {
        const hasSession = await restoreSession();
        if (!isMounted) return;

        if (!hasSession) {
          router.replace('/(auth)/login');
        }
      } catch (error) {
        if (!isMounted) return;
        console.error('Auth initialization failed:', error);
      }
    };

    initializeAuth();

    return () => {
      isMounted = false;
    };
  }, [restoreSession, router]);

  const value = {
    user,
    token,
    isLoading,
    isAuthenticated: !!token,
    signIn,
    signOut,
    restoreSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};