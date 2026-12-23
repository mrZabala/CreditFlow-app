import { z } from 'zod';

export const loanProductSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'El nombre del producto es obligatorio.')
      .max(100, 'El nombre no puede superar los 100 caracteres.'),
    defaultInterestRate: z.coerce
      .number({ invalid_type_error: 'Ingresa una tasa válida.' })
      .min(0, 'La tasa de interés debe estar entre 0% y 100%.')
      .max(100, 'La tasa de interés debe estar entre 0% y 100%.'),
    lateFeeRate: z.coerce
      .number({ invalid_type_error: 'Ingresa una tasa de mora válida.' })
      .min(0, 'La tasa de mora debe estar entre 0% y 100%.')
      .max(100, 'La tasa de mora debe estar entre 0% y 100%.'),
    minTermMonths: z.coerce
      .number({ invalid_type_error: 'Ingresa un plazo válido.' })
      .int('Debe ser un número entero.')
      .min(1, 'El plazo mínimo debe ser al menos 1 mes.')
      .max(360, 'Máximo 360 meses.'),
    maxTermMonths: z.coerce
      .number({ invalid_type_error: 'Ingresa un plazo válido.' })
      .int('Debe ser un número entero.')
      .min(1, 'Debe ser al menos 1 mes.')
      .max(360, 'El plazo máximo no puede superar 360 meses.'),
    active: z.boolean(),
  })
  .refine((data) => data.maxTermMonths >= data.minTermMonths, {
    message: 'El plazo máximo debe ser mayor o igual al plazo mínimo.',
    path: ['maxTermMonths'],
  });

export type LoanProductFormValues = z.infer<typeof loanProductSchema>;
