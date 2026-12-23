import { z } from 'zod';

export const loginSchema = z.object({
  usernameOrEmail: z
    .string()
    .trim()
    .min(1, 'Ingresa tu usuario o correo electrónico.'),
  password: z
    .string()
    .min(1, 'Ingresa tu contraseña.'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(3, 'El nombre completo debe tener al menos 3 caracteres.')
    .max(120, 'Máximo 120 caracteres.'),
  username: z
    .string()
    .trim()
    .min(3, 'El nombre de usuario debe tener al menos 3 caracteres.')
    .max(50, 'Máximo 50 caracteres.')
    .regex(/^[a-zA-Z0-9._-]+$/, 'Solo letras, números, punto, guion y guion bajo.'),
  email: z.string().trim().email('Ingresa un correo electrónico válido.'),
  password: z
    .string()
    .min(6, 'La contraseña debe tener al menos 6 caracteres.')
    .max(100, 'Máximo 100 caracteres.'),
  roleId: z.coerce.number().int().positive('Selecciona un rol válido.'),
});

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const updateUserRoleSchema = z.object({
  userId: z.coerce.number().int().positive('Ingresa un ID de usuario válido.'),
  roleId: z.coerce.number().int().positive('Selecciona un rol.'),
});

export type UpdateUserRoleFormValues = z.infer<typeof updateUserRoleSchema>;
