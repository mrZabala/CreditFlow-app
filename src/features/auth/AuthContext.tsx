import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { onSessionExpired } from '@/lib/axios';
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  getSession,
  isTokenExpired,
  parseJwtExpiration,
  setSession,
  updateStoredUser,
} from '@/lib/storage';
import { authApi } from '@/features/auth/api';
import type { LoginRequestDto, RegisterUserDto, UserDto } from '@/features/auth/types';

interface AuthContextValue {
  user: UserDto | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  tokenExpiresAt: number | null;
  login: (payload: LoginRequestDto) => Promise<UserDto>;
  register: (payload: RegisterUserDto) => Promise<UserDto>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<UserDto | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<UserDto | null>(() => getSession()?.user ?? null);
  const [tokenExpiresAt, setTokenExpiresAt] = useState<number | null>(() => {
    const token = getAccessToken();
    return token ? parseJwtExpiration(token) : null;
  });
  const [isInitializing, setIsInitializing] = useState<boolean>(() => Boolean(getSession()));

  const clearLocalAuth = useCallback(() => {
    clearSession();
    setUser(null);
    setTokenExpiresAt(null);
    queryClient.clear();
  }, [queryClient]);

  // Listen to 401 refresh failures from Axios interceptor
  useEffect(() => {
    return onSessionExpired(() => {
      clearLocalAuth();
      toast.error('Tu sesión ha expirado. Inicia sesión nuevamente.');
    });
  }, [clearLocalAuth]);

  // Hydrate and validate persisted session on app load
  useEffect(() => {
    const existing = getSession();
    if (!existing) {
      setIsInitializing(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    const hydrate = async () => {
      try {
        if (isTokenExpired(existing.token) && existing.refreshToken) {
          const refreshed = await authApi.refresh(existing.refreshToken);
          if (cancelled) return;
          setSession(refreshed);
          setUser(refreshed.user);
          setTokenExpiresAt(parseJwtExpiration(refreshed.token));
        } else {
          const me = await authApi.me(controller.signal);
          if (cancelled) return;
          updateStoredUser(me);
          setUser(me);
          const currentToken = getAccessToken();
          setTokenExpiresAt(currentToken ? parseJwtExpiration(currentToken) : null);
        }
      } catch {
        if (!cancelled) {
          clearLocalAuth();
        }
      } finally {
        if (!cancelled) {
          setIsInitializing(false);
        }
      }
    };

    void hydrate();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [clearLocalAuth]);

  const login = useCallback(async (payload: LoginRequestDto): Promise<UserDto> => {
    const auth = await authApi.login(payload);
    setSession(auth);
    setUser(auth.user);
    setTokenExpiresAt(parseJwtExpiration(auth.token));
    return auth.user;
  }, []);

  const register = useCallback(async (payload: RegisterUserDto): Promise<UserDto> => {
    const auth = await authApi.register(payload);
    setSession(auth);
    setUser(auth.user);
    setTokenExpiresAt(parseJwtExpiration(auth.token));
    return auth.user;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken) {
        await authApi.revoke(refreshToken);
      }
    } catch {
      // Even if revoke fails (expired token or network), clear local session
    } finally {
      clearLocalAuth();
    }
  }, [clearLocalAuth]);

  const refreshUser = useCallback(async (): Promise<UserDto | null> => {
    const me = await authApi.me();
    updateStoredUser(me);
    setUser(me);
    const currentToken = getAccessToken();
    setTokenExpiresAt(currentToken ? parseJwtExpiration(currentToken) : null);
    return me;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user && getAccessToken()),
      isInitializing,
      tokenExpiresAt,
      login,
      register,
      logout,
      refreshUser,
    }),
    [user, isInitializing, tokenExpiresAt, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
