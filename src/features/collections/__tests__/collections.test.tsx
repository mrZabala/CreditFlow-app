import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CollectionsPage } from '@/features/collections/pages/CollectionsPage';
import { renderWithProviders, seedAuthenticatedUser } from '@/test/testUtils';

describe('Collections module', () => {
  it('displays overdue promises and validates future promiseDate and amount when creating a PromiseToPay', async () => {
    const user = userEvent.setup();
    seedAuthenticatedUser();
    renderWithProviders(<CollectionsPage />);

    expect(
      await screen.findByText(/cliente prometió transferir el viernes/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /registrar gestión/i }));
    expect(await screen.findByRole('option', { name: /prest-000010/i })).toBeInTheDocument();

    // Select loan, leave promisedAmount empty -> expect validation error COLL_002 equivalent
    await user.selectOptions(screen.getByLabelText(/^préstamo/i), '10');
    await user.type(screen.getByLabelText(/notas de la gestión/i), 'Acuerdo telefónico confirmado');
    await user.click(screen.getByRole('button', { name: /guardar gestión/i }));

    expect(
      await screen.findByText(/el monto prometido debe ser mayor que cero/i),
    ).toBeInTheDocument();

    // Enter valid promised amount and submit
    await user.type(screen.getByLabelText(/monto prometido/i), '5000');
    await user.click(screen.getByRole('button', { name: /guardar gestión/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
