import { describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { getApiBaseUrl } from '@/config/env';
import { apiClient, onSessionExpired } from '@/lib/axios';
import { normalizeApiError } from '@/lib/errorNormalizer';
import { getAccessToken, getSession, setSession } from '@/lib/storage';
import { server } from '@/test/msw/server';
import { createFakeJwt, mockAdminUser } from '@/test/msw/handlers';

const base = getApiBaseUrl();

describe('Axios interceptors and error normalization', () => {
  it('attaches Authorization Bearer header from stored session', async () => {
    let capturedAuth: string | null = null;
    server.use(
      http.get(`${base}/clients`, ({ request }) => {
        capturedAuth = request.headers.get('authorization');
        return HttpResponse.json([]);
      }),
    );

    const token = createFakeJwt();
    setSession({ token, refreshToken: 'rt-1', user: mockAdminUser });

    await apiClient.get('/clients');
    expect(capturedAuth).toBe(`Bearer ${token}`);
  });

  it('deduplicates concurrent 401 refreshes into a single /auth/refresh request', async () => {
    let refreshCalls = 0;
    const oldToken = 'expired-token';
    const newToken = createFakeJwt(3600);

    setSession({ token: oldToken, refreshToken: 'rt-valid', user: mockAdminUser });

    server.use(
      http.get(`${base}/clients`, ({ request }) => {
        if (request.headers.get('authorization') === `Bearer ${oldToken}`) {
          return HttpResponse.json({ message: 'Expired' }, { status: 401 });
        }
        return HttpResponse.json([{ id: 1 }]);
      }),
      http.post(`${base}/auth/refresh`, async () => {
        refreshCalls += 1;
        await new Promise((r) => setTimeout(r, 25));
        return HttpResponse.json({
          token: newToken,
          refreshToken: 'rt-rotated',
          user: mockAdminUser,
        });
      }),
    );

    const [res1, res2] = await Promise.all([
      apiClient.get('/clients'),
      apiClient.get('/clients'),
    ]);

    expect(refreshCalls).toBe(1);
    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(getAccessToken()).toBe(newToken);
  });

  it('clears session and notifies listeners when refresh token fails', async () => {
    const expiredSpy = vi.fn();
    const unsubscribe = onSessionExpired(expiredSpy);

    setSession({ token: 'bad-token', refreshToken: 'bad-rt', user: mockAdminUser });

    server.use(
      http.get(`${base}/clients`, () => HttpResponse.json({ message: 'Unauthorized' }, { status: 401 })),
      http.post(`${base}/auth/refresh`, () =>
        HttpResponse.json(
          { code: 'AUTH_REFRESH_002', message: 'El refresh token ha expirado.', statusCode: 401 },
          { status: 401 },
        ),
      ),
    );

    await expect(apiClient.get('/clients')).rejects.toMatchObject({
      status: 401,
      code: 'AUTH_REFRESH_002',
    });

    expect(getSession()).toBeNull();
    expect(expiredSpy).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('normalizes ASP.NET ValidationProblemDetails and network errors', () => {
    const validationErr = normalizeApiError({
      isAxiosError: true,
      response: {
        status: 400,
        data: {
          title: 'One or more validation errors occurred.',
          errors: { Name: ['El nombre del producto es obligatorio.'] },
          traceId: 'trace-123',
        },
      },
    });

    expect(validationErr).toMatchObject({
      status: 400,
      message: 'El nombre del producto es obligatorio.',
      traceId: 'trace-123',
    });

    const netErr = normalizeApiError({
      isAxiosError: true,
      response: undefined,
    });
    expect(netErr.status).toBe(0);
    expect(netErr.code).toBe('ERR_NETWORK');
    expect(netErr.isNetworkError).toBe(true);
  });
});
