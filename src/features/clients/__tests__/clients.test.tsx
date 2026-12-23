import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { getApiBaseUrl } from '@/config/env';
import { ClientsListPage } from '@/features/clients/pages/ClientsListPage';
import { server } from '@/test/msw/server';
import { renderWithProviders, seedAuthenticatedUser } from '@/test/testUtils';

const base = getApiBaseUrl();

describe('Clients module', () => {
  it('lists clients with pagination info and creates a new client after validation', async () => {
    const user = userEvent.setup();
    seedAuthenticatedUser();
    renderWithProviders(<ClientsListPage />);

    expect(await screen.findByText('Juan Pérez')).toBeInTheDocument();
    expect(screen.getByText('Ana Gómez')).toBeInTheDocument();

    // Open create modal
    await user.click(screen.getByRole('button', { name: /nuevo cliente/i }));

    // Trigger validation on empty submit
    await user.click(screen.getByRole('button', { name: /crear cliente/i }));
    expect(await screen.findByText(/el documento debe tener al menos 5 caracteres/i)).toBeInTheDocument();

    // Fill valid fields
    await user.type(screen.getByLabelText(/número de documento/i), '402-5555555-1');
    await user.type(screen.getByLabelText(/nombre completo/i), 'Pedro Martínez');
    await user.type(screen.getByLabelText(/correo electrónico/i), 'pedro@correo.com');
    await user.type(screen.getByLabelText(/teléfono/i), '809-555-9999');
    await user.type(screen.getByLabelText(/dirección/i), 'Calle Duarte #100');

    await user.click(screen.getByRole('button', { name: /crear cliente/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('hides create/edit/delete buttons for Collector role', async () => {
    const collector = {
      id: 3,
      fullName: 'Cobrador Demo',
      username: 'collector',
      email: 'c@creditflow.local',
      role: 'Collector',
    };
    seedAuthenticatedUser(collector);
    server.use(http.get(`${base}/auth/me`, () => HttpResponse.json(collector)));

    renderWithProviders(<ClientsListPage />);

    expect(await screen.findByText('Juan Pérez')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /nuevo cliente/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /eliminar juan pérez/i })).not.toBeInTheDocument();
  });

  it('renders empty state and error state with retry button', async () => {
    const user = userEvent.setup();
    seedAuthenticatedUser();

    server.use(
      http.get(`${base}/clients/paged`, () =>
        HttpResponse.json(
          { code: 'ERR_INTERNAL_SERVER', message: 'Error temporal del servidor', statusCode: 500 },
          { status: 500 },
        ),
      ),
    );

    renderWithProviders(<ClientsListPage />);
    expect(await screen.findByText(/error temporal del servidor/i)).toBeInTheDocument();

    // Switch handler to empty response and click retry
    server.use(
      http.get(`${base}/clients/paged`, () =>
        HttpResponse.json({
          items: [],
          pageNumber: 1,
          pageSize: 10,
          totalCount: 0,
          totalPages: 0,
          hasPreviousPage: false,
          hasNextPage: false,
        }),
      ),
    );

    await user.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(await screen.findByText(/no se encontraron clientes/i)).toBeInTheDocument();
  });
});
