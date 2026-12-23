import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CreateLoanPage } from '@/features/loans/pages/CreateLoanPage';
import { renderWithProviders, seedAuthenticatedUser } from '@/test/testUtils';

describe('Loans module', () => {
  it('validates fields and runs live simulation via POST /api/loans/simulate', async () => {
    const user = userEvent.setup();
    seedAuthenticatedUser();
    renderWithProviders(<CreateLoanPage />, { initialEntries: ['/loans/new'] });

    // Wait for clients & products selects to load
    expect(await screen.findByText(/juan pérez/i)).toBeInTheDocument();
    expect(await screen.findByText(/préstamo personal/i)).toBeInTheDocument();

    // Submit empty selects -> validation error
    await user.click(screen.getByRole('button', { name: /crear préstamo/i }));
    expect(await screen.findByText('Selecciona un cliente.')).toBeInTheDocument();

    // Select client and product then simulate
    await user.selectOptions(screen.getByLabelText(/^cliente/i), '1');
    await user.selectOptions(screen.getByLabelText(/producto crediticio/i), '1');
    await user.click(screen.getByRole('button', { name: /simular cronograma/i }));

    expect(await screen.findByText(/cuota mensual/i)).toBeInTheDocument();
    expect(screen.getAllByText(/9,168/i).length).toBeGreaterThan(0);
  });
});
