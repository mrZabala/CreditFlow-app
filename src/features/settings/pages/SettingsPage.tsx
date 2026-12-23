import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Info, ShieldCheck, UserCog } from 'lucide-react';
import { toast } from 'sonner';
import { isApiError } from '@/lib/errorNormalizer';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import { PageHeader } from '@/components/common/States';
import { FormField, Input, Select } from '@/components/forms/FormFields';
import { authApi } from '@/features/auth/api';
import {
  updateUserRoleSchema,
  type UpdateUserRoleFormValues,
} from '@/features/auth/schemas';
import type { UserDto } from '@/features/auth/types';

export function SettingsPage() {
  const [updatedUser, setUpdatedUser] = useState<UserDto | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const rolesQuery = useQuery({
    queryKey: ['auth', 'roles'],
    queryFn: ({ signal }) => authApi.getRoles(signal),
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ userId, roleId }: UpdateUserRoleFormValues) =>
      authApi.updateUserRole(userId, { roleId }),
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<UpdateUserRoleFormValues>({
    resolver: zodResolver(updateUserRoleSchema),
    defaultValues: { userId: 0, roleId: 0 },
  });

  const onSubmit = async (values: UpdateUserRoleFormValues) => {
    setServerError(null);
    setUpdatedUser(null);
    try {
      const result = await updateRoleMutation.mutateAsync(values);
      setUpdatedUser(result);
      toast.success(`Rol de ${result.username} actualizado a ${result.role}.`);
    } catch (error) {
      setServerError(isApiError(error) ? error.message : 'No se pudo actualizar el rol.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Configuración y Administración"
        description="Operaciones exclusivas para administradores (política AdminOnly)."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Gestión de roles de usuario"
            description="Endpoint real: PUT /api/auth/users/{id}/role (AdminOnly)"
            action={<UserCog className="h-5 w-5 text-emerald-600" />}
          />

          {serverError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {serverError}
            </div>
          )}

          {updatedUser && (
            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
              Usuario <strong>{updatedUser.fullName}</strong> (@{updatedUser.username}) actualizado
              al rol <strong>{updatedUser.role}</strong>.
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <FormField
              id="settings-userId"
              label="ID de usuario"
              required
              error={errors.userId?.message}
              hint="El backend aún no expone GET /api/auth/users; ingresa el ID numérico del usuario."
            >
              <Input
                id="settings-userId"
                type="number"
                min="1"
                placeholder="Ej. 2"
                hasError={Boolean(errors.userId)}
                {...register('userId')}
              />
            </FormField>

            <FormField id="settings-roleId" label="Nuevo rol" required error={errors.roleId?.message}>
              <Select
                id="settings-roleId"
                hasError={Boolean(errors.roleId)}
                disabled={rolesQuery.isLoading}
                {...register('roleId', { valueAsNumber: true })}
              >
                <option value={0}>Selecciona un rol...</option>
                {(rolesQuery.data ?? []).map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name} — {role.description}
                  </option>
                ))}
              </Select>
            </FormField>

            <Button
              type="submit"
              isLoading={isSubmitting || updateRoleMutation.isPending}
              leftIcon={<ShieldCheck className="h-4 w-4" />}
            >
              Actualizar rol
            </Button>
          </form>
        </Card>

        <Card>
          <CardHeader
            title="Parámetros del sistema"
            description="Estado de integración con configuration.SystemSettings"
            action={<Badge tone="warning">Pendiente en API</Badge>}
          />
          <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300">
            <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 p-4 text-xs text-sky-800 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-300">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                La tabla <code className="font-mono">configuration.SystemSettings</code> se siembra
                con <code>AnalystMaxApprovalAmount</code>, <code>PayoffQuoteValidityHours</code> y{' '}
                <code>UpcomingDueReminderDays</code>, pero aún no existe un controlador HTTP{' '}
                <code className="font-mono">/api/settings</code> en el backend.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-950">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                Endpoints faltantes documentados en ENDPOINTS.md:
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 font-mono text-slate-600 dark:text-slate-400">
                <li>GET /api/settings (AdminOnly)</li>
                <li>PUT /api/settings/{'{key}'} (AdminOnly)</li>
                <li>GET /api/auth/users (AdminOnly)</li>
              </ul>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
