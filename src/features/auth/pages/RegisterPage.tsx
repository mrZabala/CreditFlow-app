import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { env } from '@/config/env';
import { isApiError } from '@/lib/errorNormalizer';
import { Button } from '@/components/common/Button';
import { CreditFlowLogo } from '@/components/common/CreditFlowLogo';
import { FormField, Input, Select } from '@/components/forms/FormFields';
import { authApi } from '@/features/auth/api';
import { useAuth } from '@/features/auth/AuthContext';
import { registerSchema, type RegisterFormValues } from '@/features/auth/schemas';

export function RegisterPage() {
  const { register: registerUser, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const rolesQuery = useQuery({
    queryKey: ['auth', 'roles'],
    queryFn: ({ signal }) => authApi.getRoles(signal),
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      username: '',
      email: '',
      password: '',
      roleId: 0,
    },
  });

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const user = await registerUser(values);
      toast.success(`Cuenta creada. Bienvenido, ${user.fullName}`);
      navigate('/dashboard', { replace: true });
    } catch (error) {
      setServerError(
        isApiError(error) ? error.message : 'No se pudo completar el registro.',
      );
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <CreditFlowLogo variant="full" />
        <h1 className="mt-5 text-xl font-bold text-slate-900 dark:text-white">
          Crear cuenta en {env.appName}
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Registra un usuario conectado a los roles reales del backend
        </p>

        {serverError && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <FormField id="fullName" label="Nombre completo" required error={errors.fullName?.message}>
            <Input
              id="fullName"
              placeholder="María Rodríguez"
              hasError={Boolean(errors.fullName)}
              {...register('fullName')}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="username" label="Usuario" required error={errors.username?.message}>
              <Input
                id="username"
                placeholder="mrodriguez"
                autoComplete="username"
                hasError={Boolean(errors.username)}
                {...register('username')}
              />
            </FormField>

            <FormField id="email" label="Correo electrónico" required error={errors.email?.message}>
              <Input
                id="email"
                type="email"
                placeholder="maria@empresa.com"
                autoComplete="email"
                hasError={Boolean(errors.email)}
                {...register('email')}
              />
            </FormField>
          </div>

          <FormField id="password" label="Contraseña" required error={errors.password?.message}>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="Mínimo 6 caracteres"
              hasError={Boolean(errors.password)}
              {...register('password')}
            />
          </FormField>

          <FormField
            id="roleId"
            label="Rol"
            required
            error={errors.roleId?.message}
            hint={
              rolesQuery.isError
                ? 'No se pudieron cargar los roles desde /api/auth/roles.'
                : undefined
            }
          >
            <Select
              id="roleId"
              hasError={Boolean(errors.roleId)}
              disabled={rolesQuery.isLoading}
              {...register('roleId', { valueAsNumber: true })}
            >
              <option value={0}>
                {rolesQuery.isLoading ? 'Cargando roles...' : 'Selecciona un rol'}
              </option>
              {(rolesQuery.data ?? []).map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name} — {role.description}
                </option>
              ))}
            </Select>
          </FormField>

          <Button type="submit" size="lg" className="w-full mt-2" isLoading={isSubmitting}>
            Crear cuenta
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          ¿Ya tienes una cuenta?{' '}
          <Link
            to="/login"
            className="font-semibold text-[#002F6C] hover:text-[#00469B] dark:text-[#0098A6]"
          >
            Iniciar sesión
          </Link>
        </p>
      </div>
    </div>
  );
}
