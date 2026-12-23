import { z } from 'zod';

export const onboardTenantSchema = z.object({
  companyName: z.string().trim().min(3, 'Ingresa el nombre de la empresa o financiera.'),
  taxId: z.string().trim().min(5, 'Ingresa el RNC o identificación fiscal.'),
  companyEmail: z.string().trim().email('Ingresa un correo corporativo válido.'),
  phone: z.string().trim().min(7, 'Ingresa un teléfono de contacto válido.'),
  address: z.string().trim().min(5, 'Ingresa la dirección física.'),
  subscriptionPlan: z.enum(['Basic', 'Professional', 'Enterprise']),
  maxUsers: z.coerce.number().int().min(1, 'Mínimo 1 usuario.').max(1000, 'Máximo 1000 usuarios.'),
  adminFullName: z.string().trim().min(3, 'Ingresa el nombre del administrador inicial.'),
  adminUsername: z
    .string()
    .trim()
    .min(3, 'Mínimo 3 caracteres.')
    .regex(/^[a-zA-Z0-9._-]+$/, 'Solo letras, números, punto, guion y guion bajo.'),
  adminEmail: z.string().trim().email('Ingresa un correo válido para el administrador.'),
  adminPassword: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.'),
});

export type OnboardTenantFormValues = z.infer<typeof onboardTenantSchema>;
