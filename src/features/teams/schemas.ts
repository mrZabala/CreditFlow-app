import { z } from 'zod';

export const teamFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'El nombre del equipo debe tener al menos 3 caracteres.')
    .max(120, 'Máximo 120 caracteres.'),
  description: z.string().trim().max(400, 'Máximo 400 caracteres.'),
  currency: z.enum(['DOP', 'USD', 'EUR']),
  teamGoalAmount: z.coerce
    .number({ invalid_type_error: 'Ingresa un monto válido.' })
    .min(0, 'La meta no puede ser negativa.'),
  goalDueDate: z.string().min(1, 'Selecciona la fecha límite de la meta.'),
  active: z.boolean(),
});

export type TeamFormValues = z.infer<typeof teamFormSchema>;

export const collectorGoalSchema = z.object({
  collectionGoalAmount: z.coerce
    .number({ invalid_type_error: 'Ingresa un monto válido.' })
    .positive('La meta de recolección debe ser mayor que cero.'),
  targetClientsCount: z.coerce
    .number({ invalid_type_error: 'Ingresa una cantidad válida.' })
    .int('Debe ser un número entero.')
    .min(1, 'Debe asignar al menos 1 cliente objetivo.'),
  goalDueDate: z.string().min(1, 'Selecciona la fecha de vencimiento de la meta.'),
  teamId: z.coerce.number().int().min(0),
});

export type CollectorGoalFormValues = z.infer<typeof collectorGoalSchema>;
