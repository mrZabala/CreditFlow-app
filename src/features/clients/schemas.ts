import { z } from 'zod';
import { RiskLevel } from '@/types/enums';

export const clientFormSchema = z.object({
  documentNumber: z
    .string()
    .trim()
    .min(5, 'El documento debe tener al menos 5 caracteres.')
    .max(30, 'Máximo 30 caracteres.'),
  fullName: z
    .string()
    .trim()
    .min(3, 'El nombre completo debe tener al menos 3 caracteres.')
    .max(150, 'Máximo 150 caracteres.'),
  email: z.string().trim().email('Ingresa un correo electrónico válido.'),
  phone: z
    .string()
    .trim()
    .min(7, 'Ingresa un número de teléfono válido.')
    .max(30, 'Máximo 30 caracteres.'),
  address: z
    .string()
    .trim()
    .min(5, 'Ingresa una dirección válida.')
    .max(250, 'Máximo 250 caracteres.'),
  monthlyIncome: z.coerce
    .number({ invalid_type_error: 'Ingresa un monto válido.' })
    .min(0, 'Los ingresos no pueden ser negativos.'),
  creditLimit: z.coerce
    .number({ invalid_type_error: 'Ingresa un monto válido.' })
    .min(0, 'El límite de crédito no puede ser negativo.'),
  riskLevel: z.nativeEnum(RiskLevel, {
    errorMap: () => ({ message: 'Selecciona un nivel de riesgo válido.' }),
  }),
  active: z.boolean(),
});

export type ClientFormValues = z.infer<typeof clientFormSchema>;
