import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { getApiBaseUrl } from '@/config/env';
import { normalizeApiError } from '@/lib/errorNormalizer';
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  setSession,
  type StoredSession,
} from '@/lib/storage';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _skipAuthRefresh?: boolean;
}

type SessionExpiredListener = () => void;

const sessionExpiredListeners = new Set<SessionExpiredListener>();
const serviceUnavailableListeners = new Set<SessionExpiredListener>();

export function onSessionExpired(listener: SessionExpiredListener): () => void {
  sessionExpiredListeners.add(listener);
  return () => {
    sessionExpiredListeners.delete(listener);
  };
}

export function onServiceUnavailable(listener: SessionExpiredListener): () => void {
  serviceUnavailableListeners.add(listener);
  return () => {
    serviceUnavailableListeners.delete(listener);
  };
}

function notifySessionExpired(): void {
  sessionExpiredListeners.forEach((listener) => listener());
}

function notifyServiceUnavailable(): void {
  serviceUnavailableListeners.forEach((listener) => listener());
}

/**
 * Note on CORS & cookies:
 * CreditFlow backend configures CORS with AllowAnyOrigin() and returns JWT + refreshToken in JSON body
 * (not HttpOnly cookies). Therefore withCredentials is intentionally false.
 */
export const apiClient = axios.create({
  baseURL: getApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  timeout: 30_000,
});

// Separate client without interceptors for refresh token calls to avoid infinite loops
const refreshClient = axios.create({
  baseURL: getApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  timeout: 15_000,
});

let activeRefreshPromise: Promise<StoredSession> | null = null;

async function performTokenRefresh(): Promise<StoredSession> {
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    return Promise.reject(new Error('No refresh token available'));
  }

  activeRefreshPromise = refreshClient
    .post<StoredSession>('/auth/refresh', { refreshToken })
    .then((response) => {
      const nextSession = response.data;
      setSession(nextSession);
      return nextSession;
    })
    .finally(() => {
      activeRefreshPromise = null;
    });

  return activeRefreshPromise;
}

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getAccessToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // For multipart FormData uploads, let the browser set Content-Type with its boundary
    if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }
    return config;
  },
  (error) => Promise.reject(normalizeApiError(error)),
);

const AUTH_SKIP_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh'];

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status;
    const requestUrl = originalRequest?.url ?? '';

    if (
      status === 502 ||
      status === 503 ||
      status === 504 ||
      status === 530 ||
      (!error.response && error.code === 'ERR_NETWORK')
    ) {
      notifyServiceUnavailable();
    }

    const shouldSkipRefresh =
      !originalRequest ||
      originalRequest._retry ||
      originalRequest._skipAuthRefresh ||
      AUTH_SKIP_REFRESH_PATHS.some((path) => requestUrl.includes(path));

    if (status === 401 && !shouldSkipRefresh) {
      const refreshToken = getRefreshToken();
      if (!refreshToken) {
        clearSession();
        notifySessionExpired();
        return Promise.reject(normalizeApiError(error));
      }

      originalRequest._retry = true;

      try {
        const refreshed = await performTokenRefresh();
        originalRequest.headers.Authorization = `Bearer ${refreshed.token}`;
        return await apiClient(originalRequest);
      } catch (refreshError) {
        clearSession();
        notifySessionExpired();
        return Promise.reject(normalizeApiError(refreshError));
      }
    }

    return Promise.reject(normalizeApiError(error));
  },
);

export function resetRefreshStateForTests(): void {
  activeRefreshPromise = null;
}
