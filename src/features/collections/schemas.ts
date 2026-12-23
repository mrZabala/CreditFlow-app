import { z } from 'zod';
import { CollectionChannel, CollectionOutcome } from '@/types/enums';

export const createCollectionSchema = z
  .object({
    loanId: z.coerce.number().int().positive('Selecciona un préstamo válido.'),
    actionDate: z.string().min(1, 'Selecciona la fecha de la gestión.'),
    channel: z.coerce
      .number()
      .int()
      .refine(
        (v): v is CollectionChannel =>
          Object.values(CollectionChannel).includes(v as CollectionChannel),
        'Selecciona un canal válido.',
      ),
    outcome: z.coerce
      .number()
      .int()
      .refine(
        (v): v is CollectionOutcome =>
          Object.values(CollectionOutcome).includes(v as CollectionOutcome),
        'Selecciona un resultado válido.',
      ),
    notes: z
      .string()
      .trim()
      .min(3, 'Ingresa notas de la gestión (mínimo 3 caracteres).')
      .max(1000, 'Máximo 1000 caracteres.'),
    promiseDate: z.string().optional(),
    promisedAmount: z.union([z.literal(''), z.coerce.number()]).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.outcome === CollectionOutcome.PromiseToPay) {
      if (!data.promiseDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'La fecha de promesa es obligatoria.',
          path: ['promiseDate'],
        });
      } else {
        const chosen = new Date(`${data.promiseDate}T23:59:59`);
        if (chosen.getTime() <= Date.now()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'La fecha de promesa debe ser futura.',
            path: ['promiseDate'],
          });
        }
      }

      const amount =
        data.promisedAmount === '' || data.promisedAmount === undefined
          ? 0
          : Number(data.promisedAmount);
      if (!Number.isFinite(amount) || amount <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'El monto prometido debe ser mayor que cero.',
          path: ['promisedAmount'],
        });
      }
    }
  });

export type CreateCollectionFormValues = z.infer<typeof createCollectionSchema>;
