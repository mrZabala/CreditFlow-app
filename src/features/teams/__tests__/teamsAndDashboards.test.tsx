import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { getApiBaseUrl } from '@/config/env';
import { AppRoutes } from '@/app/router';
import { DashboardPage } from '@/features/reports/pages/DashboardPage';
import { server } from '@/test/msw/server';
import { renderWithProviders, seedAuthenticatedUser } from '@/test/testUtils';

const base = getApiBaseUrl();

describe('Role-tailored Dashboards and Teams access', () => {
  it('renders Collector personalized Goal Dashboard with collection goal, collected amount, due date, and attended clients', async () => {
    const collector = {
      id: 3,
      fullName: 'Carlos Gestor',
      username: 'cgestor',
      email: 'carlos@creditflow.local',
      role: 'Collector',
    };
    seedAuthenticatedUser(collector);
    server.use(http.get(`${base}/auth/me`, () => HttpResponse.json(collector)));

    renderWithProviders(<DashboardPage />);

    expect(await screen.findByText(/mi meta de cobros · carlos gestor/i)).toBeInTheDocument();
    expect(await screen.findByText(/185,000/i)).toBeInTheDocument();
    expect(screen.getByText(/300,000/i)).toBeInTheDocument();
    expect(screen.getByText(/16 días restantes/i)).toBeInTheDocument();
    expect(screen.getByText(/clientes atendidos/i)).toBeInTheDocument();
  });

  it('renders Admin Team Performance Dashboard showing per-collector collection figures', async () => {
    seedAuthenticatedUser();
    renderWithProviders(<DashboardPage />);

    expect(
      await screen.findByText(/centro de comando · rendimiento de equipos/i),
    ).toBeInTheDocument();
    expect(await screen.findByText('Carlos Gestor')).toBeInTheDocument();
    expect(screen.getByText('Laura Cobros')).toBeInTheDocument();
    expect(screen.getByText(/245,000/i)).toBeInTheDocument();
  });

  it('renders Analyst Intelligence & Early-Warning Radar Dashboard and blocks Analyst from /teams with 403', async () => {
    const analyst = {
      id: 2,
      fullName: 'Ana Analista',
      username: 'aanalista',
      email: 'ana@creditflow.local',
      role: 'Analyst',
    };
    seedAuthenticatedUser(analyst);
    server.use(http.get(`${base}/auth/me`, () => HttpResponse.json(analyst)));

    const { unmount } = renderWithProviders(<DashboardPage />);
    expect(
      await screen.findByText(/inteligencia de cartera, riesgo y calidad/i),
    ).toBeInTheDocument();
    // Laura Cobros is at 40% with 5 days left -> flagged in Early Warning Radar!
    expect(await screen.findByText(/radar de alertas tempranas/i)).toBeInTheDocument();
    expect(screen.getByText('Laura Cobros')).toBeInTheDocument();
    unmount();

    renderWithProviders(<AppRoutes />, { initialEntries: ['/teams'] });
    expect(await screen.findByText(/error 403/i)).toBeInTheDocument();
  });

  it('blocks TenantAdmin from SuperAdminOnly /tenants route with 403 and allows SuperAdmin', async () => {
    seedAuthenticatedUser(); // TenantAdmin
    const { unmount } = renderWithProviders(<AppRoutes />, { initialEntries: ['/tenants'] });
    expect(await screen.findByText(/error 403/i)).toBeInTheDocument();
    unmount();

    const superAdmin = {
      id: 99,
      fullName: 'Global SuperAdmin',
      username: 'superadmin',
      email: 'super@creditflow.do',
      role: 'SuperAdmin',
    };
    seedAuthenticatedUser(superAdmin);
    server.use(http.get(`${base}/auth/me`, () => HttpResponse.json(superAdmin)));

    renderWithProviders(<AppRoutes />, { initialEntries: ['/tenants'] });
    expect(await screen.findByText('Financiera Demo')).toBeInTheDocument();
  });
});
