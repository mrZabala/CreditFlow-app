const normalizeBaseUrl = (url: string): string => url.replace(/\/+$/, '');
const normalizePrefix = (prefix: string): string => {
  const trimmed = prefix.trim();
  if (!trimmed) return '';
  return `/${trimmed.replace(/^\/+|\/+$/g, '')}`;
};

export const env = {
  apiUrl: normalizeBaseUrl(import.meta.env.VITE_API_URL ?? 'http://localhost:5050'),
  apiPrefix: normalizePrefix(import.meta.env.VITE_API_PREFIX ?? '/api'),
  appName: import.meta.env.VITE_APP_NAME ?? 'CreditFlow',
} as const;

export const getApiBaseUrl = (): string => `${env.apiUrl}${env.apiPrefix}`;
