import type { ReactNode } from 'react';
import { render, type RenderOptions } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient } from '@tanstack/react-query';
import { AppProviders } from '@/app/providers';
import { setSession, type StoredUser } from '@/lib/storage';
import { createFakeJwt, mockAdminUser } from '@/test/msw/handlers';

export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
}

export function seedAuthenticatedUser(user: StoredUser = mockAdminUser): void {
  setSession({
    token: createFakeJwt(3600),
    refreshToken: 'refresh-token-valid',
    user,
  });
}

export function renderWithProviders(
  ui: ReactNode,
  {
    initialEntries = ['/'],
    ...renderOptions
  }: RenderOptions & { initialEntries?: string[] } = {},
) {
  const client = createTestQueryClient();
  return render(
    <AppProviders client={client}>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </AppProviders>,
    renderOptions,
  );
}
