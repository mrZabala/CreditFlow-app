import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { getApiBaseUrl } from '@/config/env';
import { AppRoutes } from '@/app/router';
import { server } from '@/test/msw/server';
import { renderWithProviders, seedAuthenticatedUser } from '@/test/testUtils';

const base = getApiBaseUrl();

describe('Authentication, protected routes, and role permissions', () => {
  it('redirects unauthenticated users to /login and preserves redirect target after login', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, { initialEntries: ['/clients'] });

    expect(await screen.findByRole('heading', { name: /iniciar sesión/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/usuario o correo/i), 'admin');
    await user.type(screen.getByLabelText(/^contraseña/i), 'Admin123!');
    await user.click(screen.getByRole('button', { name: /entrar a creditflow/i }));

    expect(await screen.findByRole('heading', { name: /^clientes$/i })).toBeInTheDocument();
  });

  it('displays server error when login credentials are invalid', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, { initialEntries: ['/login'] });

    await user.type(screen.getByLabelText(/usuario o correo/i), 'wrong');
    await user.type(screen.getByLabelText(/^contraseña/i), 'wrong');
    await user.click(screen.getByRole('button', { name: /entrar a creditflow/i }));

    expect(
      await screen.findByText(/las credenciales proporcionadas no son válidas/i),
    ).toBeInTheDocument();
  });

  it('shows 403 forbidden screen when Collector tries to access AdminOnly /settings', async () => {
    const collector = {
      id: 3,
      fullName: 'Carlos Cobrador',
      username: 'collector1',
      email: 'collector@creditflow.local',
      role: 'Collector',
    };
    seedAuthenticatedUser(collector);
    server.use(http.get(`${base}/auth/me`, () => HttpResponse.json(collector)));

    renderWithProviders(<AppRoutes />, { initialEntries: ['/settings'] });

    expect(await screen.findByText(/error 403/i)).toBeInTheDocument();
    expect(screen.getByText(/no tienes permisos para ver esta sección/i)).toBeInTheDocument();
  });

  it('allows logging out from profile dropdown and redirects to login', async () => {
    const user = userEvent.setup();
    seedAuthenticatedUser();
    renderWithProviders(<AppRoutes />, { initialEntries: ['/profile'] });

    expect(await screen.findByRole('heading', { name: /mi perfil/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /administrador creditflow/i }));
    await user.click(screen.getByRole('menuitem', { name: /cerrar sesión/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /iniciar sesión/i })).toBeInTheDocument();
    });
  });
});
