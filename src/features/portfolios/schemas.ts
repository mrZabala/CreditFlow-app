import { z } from 'zod';
import {
  CollectionChannel,
  CollectionOutcome,
  PaymentMethod,
  PortfolioAccountStatus,
  PortfolioCollectionType,
} from '@/types/enums';
import { CaseLifecycleStatus, PaymentPlanFrequency } from '@/features/portfolios/types';

export const importPortfolioMetaSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'Ingresa un nombre descriptivo para la cartera.')
    .max(120, 'Máximo 120 caracteres.'),
  sourceEntity: z
    .string()
    .trim()
    .min(2, 'Indica el banco o entidad cedente (ej. Banco Popular, BHD).')
    .max(120, 'Máximo 120 caracteres.'),
  collectionType: z.nativeEnum(PortfolioCollectionType, {
    errorMap: () => ({ message: 'Selecciona el tipo de cartera.' }),
  }),
});

export type ImportPortfolioMetaValues = z.infer<typeof importPortfolioMetaSchema>;

export const logAccountActionSchema = z
  .object({
    channel: z.nativeEnum(CollectionChannel, {
      errorMap: () => ({ message: 'Selecciona un canal de contacto.' }),
    }),
    outcome: z.nativeEnum(CollectionOutcome, {
      errorMap: () => ({ message: 'Selecciona un resultado.' }),
    }),
    newStatus: z.nativeEnum(PortfolioAccountStatus, {
      errorMap: () => ({ message: 'Selecciona el nuevo estado de la cuenta.' }),
    }),
    notes: z
      .string()
      .trim()
      .min(3, 'Ingresa el detalle de la gestión (mínimo 3 caracteres).')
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

export type LogAccountActionFormValues = z.infer<typeof logAccountActionSchema>;

export const registerAccountPaymentSchema = z.object({
  amount: z.coerce.number().positive('El monto del abono debe ser mayor que cero.'),
  paymentMethod: z.nativeEnum(PaymentMethod, {
    errorMap: () => ({ message: 'Selecciona el método de pago.' }),
  }),
  paymentDate: z.string().min(1, 'Selecciona la fecha de pago.'),
  referenceNumber: z.string().trim().max(120, 'Máximo 120 caracteres.').optional(),
  notes: z.string().trim().max(500, 'Máximo 500 caracteres.').optional(),
});

export type RegisterAccountPaymentFormValues = z.infer<typeof registerAccountPaymentSchema>;

export const createPaymentPlanSchema = z
  .object({
    agreedTotalAmount: z.coerce.number().positive('El monto acordado debe ser mayor que cero.'),
    downPaymentAmount: z.coerce.number().min(0, 'El abono inicial no puede ser negativo.'),
    installmentsCount: z.coerce
      .number()
      .int('Debe ser un número entero.')
      .min(1, 'Mínimo 1 cuota.')
      .max(60, 'Máximo 60 cuotas.'),
    frequency: z.nativeEnum(PaymentPlanFrequency, {
      errorMap: () => ({ message: 'Selecciona la frecuencia.' }),
    }),
    firstDueDate: z.string().min(1, 'Indica la fecha del primer pago.'),
    notes: z.string().trim().max(500, 'Máximo 500 caracteres.').optional(),
  })
  .superRefine((data, ctx) => {
    if (data.downPaymentAmount >= data.agreedTotalAmount) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'El abono inicial debe ser menor que el monto total acordado.',
        path: ['downPaymentAmount'],
      });
    }
  });

export type CreatePaymentPlanFormValues = z.infer<typeof createPaymentPlanSchema>;

export const reopenCaseSchema = z.object({
  targetStatus: z.union([
    z.literal(CaseLifecycleStatus.New),
    z.literal(CaseLifecycleStatus.InProgress),
  ]),
  reason: z
    .string()
    .trim()
    .min(5, 'El motivo de reapertura es obligatorio (mínimo 5 caracteres).')
    .max(500, 'Máximo 500 caracteres.'),
});

export type ReopenCaseFormValues = z.infer<typeof reopenCaseSchema>;
