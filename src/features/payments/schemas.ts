import { z } from 'zod';
import { PaymentMethod } from '@/types/enums';

export const createPaymentSchema = z.object({
  loanId: z.coerce.number().int().positive('Selecciona un préstamo válido.'),
  amount: z.coerce
    .number({ invalid_type_error: 'Ingresa un monto válido.' })
    .positive('El monto del pago debe ser mayor que cero.'),
  paymentDate: z.string().min(1, 'Selecciona la fecha del pago.'),
  paymentMethod: z.nativeEnum(PaymentMethod, {
    errorMap: () => ({ message: 'Selecciona un método de pago válido.' }),
  }),
  referenceNumber: z.string().trim().max(100, 'Máximo 100 caracteres.'),
  notes: z.string().trim().max(500, 'Máximo 500 caracteres.'),
});

export type CreatePaymentFormValues = z.infer<typeof createPaymentSchema>;
