export interface StoredUser {
  id: number;
  tenantId?: number | null;
  fullName: string;
  username: string;
  email: string;
  role: string;
  lastLoginDate?: string | null;
}

export interface StoredSession {
  token: string;
  refreshToken: string;
  user: StoredUser;
}

const SESSION_KEY = 'creditflow.session.v1';
const THEME_KEY = 'creditflow.theme.v1';

export type ThemeMode = 'light' | 'dark';

let inMemorySession: StoredSession | null = null;

function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function getSession(): StoredSession | null {
  if (inMemorySession) return inMemorySession;
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (parsed.token && parsed.refreshToken && parsed.user) {
      inMemorySession = parsed as StoredSession;
      return inMemorySession;
    }
    return null;
  } catch {
    return null;
  }
}

export function setSession(session: StoredSession): void {
  inMemorySession = session;
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors; in-memory session remains active
  }
}

export function updateStoredUser(user: StoredUser): void {
  const current = getSession();
  if (!current) return;
  setSession({ ...current, user });
}

export function clearSession(): void {
  inMemorySession = null;
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getAccessToken(): string | null {
  return getSession()?.token ?? null;
}

export function getRefreshToken(): string | null {
  return getSession()?.refreshToken ?? null;
}

export function parseJwtExpiration(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || !parts[1]) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => `%${`00${c.charCodeAt(0).toString(16)}`.slice(-2)}`)
        .join(''),
    );
    const payload = JSON.parse(jsonPayload) as { exp?: number };
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string, bufferSeconds = 30): boolean {
  const expMs = parseJwtExpiration(token);
  if (!expMs) return false;
  return Date.now() >= expMs - bufferSeconds * 1000;
}

export function getStoredTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) return 'dark';
  } catch {
    // Ignore
  }
  return 'light';
}

export function setStoredTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore
  }
}
