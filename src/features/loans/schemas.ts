import { z } from 'zod';

export const createLoanSchema = z
  .object({
    clientId: z.coerce.number().int().positive('Selecciona un cliente.'),
    loanProductId: z.coerce.number().int().positive('Selecciona un producto crediticio.'),
    principalAmount: z.coerce
      .number({ invalid_type_error: 'Ingresa un monto válido.' })
      .positive('El monto principal debe ser mayor que cero.'),
    termMonths: z.coerce
      .number({ invalid_type_error: 'Ingresa un plazo válido.' })
      .int('El plazo debe ser un número entero.')
      .min(1, 'El plazo debe ser al menos 1 mes.')
      .max(360, 'El plazo máximo es 360 meses.'),
    interestRate: z
      .union([z.literal(''), z.coerce.number().min(0, 'La tasa no puede ser negativa.').max(100, 'Máximo 100%.')])
      .optional(),
    startDate: z.string().min(1, 'Selecciona la fecha de desembolso.'),
    firstPaymentDate: z.string().min(1, 'Selecciona la fecha del primer pago.'),
  })
  .refine(
    (data) => {
      if (!data.startDate || !data.firstPaymentDate) return true;
      return data.firstPaymentDate >= data.startDate;
    },
    {
      message: 'La fecha del primer pago no puede ser anterior a la fecha de desembolso.',
      path: ['firstPaymentDate'],
    },
  );

export type CreateLoanFormValues = z.infer<typeof createLoanSchema>;
