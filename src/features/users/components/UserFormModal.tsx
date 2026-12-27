import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AppRoles, formatRoleLabel } from '@/config/permissions';
import { isApiError } from '@/lib/errorNormalizer';
import { Button } from '@/components/common/Button';
import { FormField, Input, Select } from '@/components/forms/FormFields';
import { Modal } from '@/components/modals/Modal';
import { authApi } from '@/features/auth/api';
import { useAuth } from '@/features/auth/AuthContext';
import { useCreateUser, useUpdateUser } from '@/features/users/hooks';
import {
  createUserSchema,
  editUserSchema,
  type CreateUserFormValues,
  type EditUserFormValues,
} from '@/features/users/schemas';
import type { ManagedUserDto } from '@/features/users/types';

export function UserFormModal({
  open,
  onClose,
  user,
}: {
  open: boolean;
  onClose: () => void;
  user?: ManagedUserDto | null;
}) {
  const { user: currentUser } = useAuth();
  const isEditing = Boolean(user);
  const createMutation = useCreateUser();
  const updateMutation = useUpdateUser();
  const [serverError, setServerError] = useState<string | null>(null);

  const rolesQuery = useQuery({
    queryKey: ['auth', 'roles'],
    queryFn: ({ signal }) => authApi.getRoles(signal),
    enabled: open,
  });

  const allowedRoles = useMemo(() => {
    const roles = rolesQuery.data ?? [];
    if (currentUser?.role === AppRoles.SuperAdmin) return roles;
    if (currentUser?.role === AppRoles.Supervisor) {
      return roles.filter(
        (r) =>
          r.name.toLowerCase() === AppRoles.Supervisor.toLowerCase() ||
          r.name.toLowerCase() === AppRoles.Collector.toLowerCase(),
      );
    }
    return roles.filter(
      (r) =>
        r.name.toLowerCase() === AppRoles.TenantAdmin.toLowerCase() ||
        r.name.toLowerCase() === AppRoles.Supervisor.toLowerCase() ||
        r.name.toLowerCase() === AppRoles.Collector.toLowerCase(),
    );
  }, [rolesQuery.data, currentUser?.role]);

  const createForm = useForm<CreateUserFormValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      fullName: '',
      username: '',
      email: '',
      password: '',
      roleId: 0,
    },
  });

  const editForm = useForm<EditUserFormValues>({
    resolver: zodResolver(editUserSchema),
    defaultValues: {
      fullName: '',
      email: '',
      roleId: 0,
      active: true,
      newPassword: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (user) {
      editForm.reset({
        fullName: user.fullName,
        email: user.email,
        roleId: user.roleId,
        active: user.active,
        newPassword: '',
      });
    } else {
      createForm.reset({
        fullName: '',
        username: '',
        email: '',
        password: '',
        roleId: 0,
      });
    }
  }, [open, user, createForm, editForm]);

  const busy = createMutation.isPending || updateMutation.isPending;

  const handleCreate = async (values: CreateUserFormValues) => {
    setServerError(null);
    try {
      await createMutation.mutateAsync(values);
      toast.success(`Usuario @${values.username} creado correctamente.`);
      onClose();
    } catch (error) {
      setServerError(isApiError(error) ? error.message : 'No se pudo crear el usuario.');
    }
  };

  const handleEdit = async (values: EditUserFormValues) => {
    if (!user) return;
    setServerError(null);
    try {
      await updateMutation.mutateAsync({
        id: user.id,
        payload: {
          fullName: values.fullName,
          email: values.email,
          roleId: values.roleId,
          active: values.active,
          newPassword: values.newPassword.trim() ? values.newPassword : null,
        },
      });
      toast.success(`Usuario ${values.fullName} actualizado.`);
      onClose();
    } catch (error) {
      setServerError(isApiError(error) ? error.message : 'No se pudo actualizar el usuario.');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? `Editar usuario · @${user?.username}` : 'Crear nuevo usuario'}
      description="Administradores y supervisores pueden crear, editar y asignar roles operativos dentro de la empresa."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form={isEditing ? 'edit-user-form' : 'create-user-form'}
            isLoading={busy}
          >
            {isEditing ? 'Guardar cambios' : 'Crear usuario'}
          </Button>
        </>
      }
    >
      {serverError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {serverError}
        </div>
      )}

      {!isEditing ? (
        <form
          id="create-user-form"
          onSubmit={createForm.handleSubmit(handleCreate)}
          className="grid gap-4 sm:grid-cols-2"
          noValidate
        >
          <FormField
            id="usr-fullName"
            label="Nombre completo"
            required
            error={createForm.formState.errors.fullName?.message}
            className="sm:col-span-2"
          >
            <Input
              id="usr-fullName"
              placeholder="Carlos Santana"
              hasError={Boolean(createForm.formState.errors.fullName)}
              {...createForm.register('fullName')}
            />
          </FormField>

          <FormField
            id="usr-username"
            label="Usuario"
            required
            error={createForm.formState.errors.username?.message}
          >
            <Input
              id="usr-username"
              placeholder="csantana"
              hasError={Boolean(createForm.formState.errors.username)}
              {...createForm.register('username')}
            />
          </FormField>

          <FormField
            id="usr-email"
            label="Correo electrónico"
            required
            error={createForm.formState.errors.email?.message}
          >
            <Input
              id="usr-email"
              type="email"
              placeholder="carlos@creditflow.do"
              hasError={Boolean(createForm.formState.errors.email)}
              {...createForm.register('email')}
            />
          </FormField>

          <FormField
            id="usr-password"
            label="Contraseña inicial"
            required
            error={createForm.formState.errors.password?.message}
          >
            <Input
              id="usr-password"
              type="password"
              placeholder="Mínimo 8 caracteres"
              hasError={Boolean(createForm.formState.errors.password)}
              {...createForm.register('password')}
            />
          </FormField>

          <FormField
            id="usr-roleId"
            label="Rol asignado"
            required
            error={createForm.formState.errors.roleId?.message}
          >
            <Select
              id="usr-roleId"
              hasError={Boolean(createForm.formState.errors.roleId)}
              disabled={rolesQuery.isLoading}
              {...createForm.register('roleId', { valueAsNumber: true })}
            >
              <option value={0}>Selecciona un rol...</option>
              {allowedRoles.map((role) => (
                <option key={role.id} value={role.id}>
                  {formatRoleLabel(role.name)} ({role.name})
                </option>
              ))}
            </Select>
          </FormField>
        </form>
      ) : (
        <form
          id="edit-user-form"
          onSubmit={editForm.handleSubmit(handleEdit)}
          className="grid gap-4 sm:grid-cols-2"
          noValidate
        >
          <FormField
            id="edit-fullName"
            label="Nombre completo"
            required
            error={editForm.formState.errors.fullName?.message}
            className="sm:col-span-2"
          >
            <Input
              id="edit-fullName"
              hasError={Boolean(editForm.formState.errors.fullName)}
              {...editForm.register('fullName')}
            />
          </FormField>

          <FormField
            id="edit-email"
            label="Correo electrónico"
            required
            error={editForm.formState.errors.email?.message}
          >
            <Input
              id="edit-email"
              type="email"
              hasError={Boolean(editForm.formState.errors.email)}
              {...editForm.register('email')}
            />
          </FormField>

          <FormField
            id="edit-roleId"
            label="Rol asignado"
            required
            error={editForm.formState.errors.roleId?.message}
          >
            <Select
              id="edit-roleId"
              hasError={Boolean(editForm.formState.errors.roleId)}
              disabled={rolesQuery.isLoading}
              {...editForm.register('roleId', { valueAsNumber: true })}
            >
              <option value={0}>Selecciona un rol...</option>
              {allowedRoles.map((role) => (
                <option key={role.id} value={role.id}>
                  {formatRoleLabel(role.name)} ({role.name})
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            id="edit-newPassword"
            label="Nueva contraseña (opcional)"
            error={editForm.formState.errors.newPassword?.message}
            hint="Déjalo vacío para mantener la contraseña actual."
            className="sm:col-span-2"
          >
            <Input
              id="edit-newPassword"
              type="password"
              placeholder="Solo si deseas restablecer la contraseña"
              hasError={Boolean(editForm.formState.errors.newPassword)}
              {...editForm.register('newPassword')}
            />
          </FormField>

          <div className="sm:col-span-2">
            <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300 text-[#002F6C] focus:ring-[#002F6C]"
                {...editForm.register('active')}
              />
              Usuario activo (puede iniciar sesión y recibir carteras)
            </label>
          </div>
        </form>
      )}
    </Modal>
  );
}
