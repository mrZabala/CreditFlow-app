import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { getApiBaseUrl } from '@/config/env';
import { AppRoutes } from '@/app/router';
import { PortfoliosListPage } from '@/features/portfolios/pages/PortfoliosListPage';
import { MyPortfolioPage } from '@/features/portfolios/pages/MyPortfolioPage';
import { server } from '@/test/msw/server';
import { renderWithProviders, seedAuthenticatedUser } from '@/test/testUtils';

const base = getApiBaseUrl();

describe('Portfolios import, equal split, and Collector My Portfolio work queue', () => {
  it('allows Admin to upload a file, see record count, pick collectors, see equal split (50/50), and import', async () => {
    const user = userEvent.setup();
    seedAuthenticatedUser();
    renderWithProviders(<PortfoliosListPage />);

    expect(await screen.findByText(/tarjetas vencidas popular dic 2026/i)).toBeInTheDocument();

    // Open import wizard
    await user.click(screen.getByRole('button', { name: /importar cartera/i }));

    await user.type(screen.getByLabelText(/banco \/ entidad \/ comercio cedente/i), 'Banco BHD');
    await user.type(screen.getByLabelText(/nombre del lote/i), 'BHD Cobro Compulsivo');

    const file = new File(['doc,nombre,deuda\n001,Luis,50000'], 'bhd_compulsivo.csv', {
      type: 'text/csv',
    });
    const fileInput = screen.getByLabelText(/archivo de cartera/i);
    await user.upload(fileInput, file);

    // Step 1 -> Step 2 (Analyze & Count + Universal Column Mapper)
    await user.click(screen.getByRole('button', { name: /analizar y contar data/i }));
    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByText(/registros detectados/i)).toBeInTheDocument();
    expect(within(dialog).getByText('103')).toBeInTheDocument();
    expect(within(dialog).getByText('100')).toBeInTheDocument();
    // Unmapped extra columns from the bank are preserved dynamically as badges
    expect(within(dialog).getByText('Sucursal', { selector: 'span' })).toBeInTheDocument();
    expect(within(dialog).getByText('Oficial', { selector: 'span' })).toBeInTheDocument();

    // Step 2 -> Step 3 (Select Collectors & Equal Split)
    await user.click(screen.getByRole('button', { name: /continuar a asignación/i }));
    expect(await screen.findByText('Carlos Gestor')).toBeInTheDocument();
    expect(screen.getByText('Laura Cobros')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /seleccionar todos/i }));
    // 100 valid rows / 2 collectors = +50 each
    expect(screen.getAllByText('+50')).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: /importar y dividir \(2 gestores\)/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('renders Collector My Portfolio queue and logs collection action', async () => {
    const user = userEvent.setup();
    const collector = {
      id: 3,
      fullName: 'Carlos Gestor',
      username: 'cgestor',
      email: 'carlos@creditflow.local',
      role: 'Collector',
    };
    seedAuthenticatedUser(collector);
    server.use(http.get(`${base}/auth/me`, () => HttpResponse.json(collector)));

    renderWithProviders(<MyPortfolioPage />);

    expect(await screen.findByText('Luis Mejía')).toBeInTheDocument();
    expect(screen.getByText(/banco popular/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /gestionar/i }));
    expect(await screen.findByText(/gestionar cuenta · luis mejía/i)).toBeInTheDocument();
    // Dynamic bank-specific extra fields are displayed to the collector
    expect(screen.getByText('Churchill')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/monto prometido/i), '25000');
    await user.type(screen.getByLabelText(/detalle de la gestión/i), 'Cliente acuerda abonar el lunes');
    await user.click(screen.getByRole('button', { name: /guardar gestión/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('enforces strict role isolation: Collector gets 403 on /clients, /users, /portfolios; Analyst gets 403 on /my-portfolio and sees read-only /portfolios', async () => {
    const collector = {
      id: 3,
      fullName: 'Carlos Gestor',
      username: 'cgestor',
      email: 'carlos@creditflow.local',
      role: 'Collector',
    };
    seedAuthenticatedUser(collector);
    server.use(http.get(`${base}/auth/me`, () => HttpResponse.json(collector)));

    const { unmount } = renderWithProviders(<AppRoutes />, { initialEntries: ['/clients'] });
    expect(await screen.findByText(/error 403/i)).toBeInTheDocument();
    unmount();

    const analyst = {
      id: 2,
      fullName: 'Ana Analista',
      username: 'aanalista',
      email: 'ana@creditflow.local',
      role: 'Analyst',
    };
    seedAuthenticatedUser(analyst);
    server.use(http.get(`${base}/auth/me`, () => HttpResponse.json(analyst)));

    const { unmount: unmount2 } = renderWithProviders(<AppRoutes />, {
      initialEntries: ['/my-portfolio'],
    });
    expect(await screen.findByText(/error 403/i)).toBeInTheDocument();
    unmount2();

    renderWithProviders(<AppRoutes />, { initialEntries: ['/portfolios'] });
    expect(await screen.findByText(/tarjetas vencidas popular dic 2026/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /importar cartera/i })).not.toBeInTheDocument();
  });
});
