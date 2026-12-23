import { z } from 'zod';

export const createUserSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(3, 'El nombre completo debe tener al menos 3 caracteres.')
    .max(120, 'Máximo 120 caracteres.'),
  username: z
    .string()
    .trim()
    .min(3, 'El usuario debe tener al menos 3 caracteres.')
    .max(50, 'Máximo 50 caracteres.')
    .regex(/^[a-zA-Z0-9._-]+$/, 'Solo letras, números, punto, guion y guion bajo.'),
  email: z.string().trim().email('Ingresa un correo electrónico válido.'),
  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres.')
    .max(100, 'Máximo 100 caracteres.'),
  roleId: z.coerce.number().int().positive('Selecciona un rol.'),
});

export type CreateUserFormValues = z.infer<typeof createUserSchema>;

export const editUserSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(3, 'El nombre completo debe tener al menos 3 caracteres.')
    .max(120, 'Máximo 120 caracteres.'),
  email: z.string().trim().email('Ingresa un correo electrónico válido.'),
  roleId: z.coerce.number().int().positive('Selecciona un rol.'),
  active: z.boolean(),
  newPassword: z
    .string()
    .refine(
      (val) => val.length === 0 || val.length >= 8,
      'Si cambias la contraseña, debe tener al menos 8 caracteres.',
    ),
});

export type EditUserFormValues = z.infer<typeof editUserSchema>;
