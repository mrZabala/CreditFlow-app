import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CreatePaymentModal } from '@/features/payments/components/CreatePaymentModal';
import { renderWithProviders, seedAuthenticatedUser } from '@/test/testUtils';

describe('Payments module', () => {
  it('validates positive amount and registers payment showing receipt and allocation breakdown', async () => {
    const user = userEvent.setup();
    seedAuthenticatedUser();
    const onClose = vi.fn();

    renderWithProviders(
      <CreatePaymentModal open onClose={onClose} defaultLoanId={10} maxBalance={92000} />,
    );

    // Submitting 0 amount triggers Zod validation
    await user.click(screen.getByRole('button', { name: /aplicar pago/i }));
    expect(
      await screen.findByText(/el monto del pago debe ser mayor que cero/i),
    ).toBeInTheDocument();

    // Enter valid amount
    const amountInput = screen.getByLabelText(/monto a pagar/i);
    await user.clear(amountInput);
    await user.type(amountInput, '9168');
    await user.type(screen.getByLabelText(/número de referencia/i), 'TRF-001');
    await user.click(screen.getByRole('button', { name: /aplicar pago/i }));

    expect(await screen.findByText(/recibo pag-000500/i)).toBeInTheDocument();
    expect(screen.getByText(/comprobante de pago aplicado/i)).toBeInTheDocument();
  });
});
