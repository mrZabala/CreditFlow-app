import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CheckCircle2,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { isApiError } from '@/lib/errorNormalizer';
import { formatDate, formatNumber } from '@/utils/formatters';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState, ErrorState, PageHeader, TableSkeleton } from '@/components/common/States';
import { FormField, Input, Select } from '@/components/forms/FormFields';
import { Modal } from '@/components/modals/Modal';
import { tenantsApi } from '@/features/tenants/api';
import type { OnboardTenantRequestDto, TenantDto } from '@/features/tenants/types';

const INITIAL_CREATE_FORM: OnboardTenantRequestDto = {
  companyName: '',
  taxId: '',
  companyEmail: '',
  phone: '',
  address: '',
  subscriptionPlan: 'Enterprise',
  maxUsers: 25,
  timeZone: 'America/Santo_Domingo',
  adminFullName: '',
  adminUsername: '',
  adminEmail: '',
  adminPassword: '',
};

export function TenantsManagementPage() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<OnboardTenantRequestDto>(INITIAL_CREATE_FORM);
  const [editingTenant, setEditingTenant] = useState<TenantDto | null>(null);
  const [editPlan, setEditPlan] = useState('Enterprise');
  const [editMaxUsers, setEditMaxUsers] = useState(25);
  const [serverError, setServerError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['tenants'],
    queryFn: ({ signal }) => tenantsApi.getAll(signal),
  });

  const createMutation = useMutation({
    mutationFn: (payload: OnboardTenantRequestDto) => tenantsApi.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tenants'] });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) =>
      tenantsApi.updateStatus(id, isActive),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tenants'] });
    },
  });

  const limitsMutation = useMutation({
    mutationFn: ({
      id,
      subscriptionPlan,
      maxUsers,
    }: {
      id: number;
      subscriptionPlan: string;
      maxUsers: number;
    }) => tenantsApi.updateLimits(id, { subscriptionPlan, maxUsers }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tenants'] });
    },
  });

  const tenants = query.data ?? [];
  const kpis = useMemo(() => {
    const active = tenants.filter((t) => t.isActive).length;
    const suspended = tenants.length - active;
    const totalUsers = tenants.reduce((acc, t) => acc + (t.currentUsersCount ?? 0), 0);
    return { total: tenants.length, active, suspended, totalUsers };
  }, [tenants]);

  const handleToggleStatus = async (tenant: TenantDto) => {
    try {
      await statusMutation.mutateAsync({ id: tenant.id, isActive: !tenant.isActive });
      toast.success(
        `Empresa "${tenant.companyName || tenant.name}" ${!tenant.isActive ? 'activada' : 'suspendida'}.`,
      );
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo actualizar el estado del tenant.');
    }
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    if (
      !form.companyName.trim() ||
      !form.taxId.trim() ||
      !form.adminFullName.trim() ||
      !form.adminUsername.trim() ||
      !form.adminEmail.trim() ||
      form.adminPassword.length < 8
    ) {
      setServerError(
        'Completa todos los campos obligatorios de la empresa y del TenantAdmin (contraseña mín. 8 caracteres).',
      );
      return;
    }
    try {
      const created = await createMutation.mutateAsync({
        ...form,
        maxUsers: Number(form.maxUsers),
      });
      toast.success(
        `Empresa "${created.companyName || created.name}" creada con su TenantAdmin (@${form.adminUsername}).`,
      );
      setCreateOpen(false);
      setForm(INITIAL_CREATE_FORM);
    } catch (error) {
      setServerError(isApiError(error) ? error.message : 'No se pudo crear la empresa.');
    }
  };

  const handleSaveLimits = async () => {
    if (!editingTenant) return;
    if (editMaxUsers < 1) {
      toast.error('El límite de usuarios debe ser mayor a 0.');
      return;
    }
    try {
      await limitsMutation.mutateAsync({
        id: editingTenant.id,
        subscriptionPlan: editPlan,
        maxUsers: Number(editMaxUsers),
      });
      toast.success(`Plan y límite actualizados para ${editingTenant.companyName || editingTenant.name}.`);
      setEditingTenant(null);
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo actualizar el plan.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Backoffice SaaS · Empresas y Tenants (SuperAdmin)"
        description="Creación atómica de empresas, configuración de planes/cupos y control de acceso multi-tenant."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={() => {
                setServerError(null);
                setForm(INITIAL_CREATE_FORM);
                setCreateOpen(true);
              }}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Crear Nueva Empresa
            </Button>
            <Button
              variant="outline"
              onClick={() => void query.refetch()}
              isLoading={query.isFetching}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              Actualizar
            </Button>
          </div>
        }
      />

      {/* Global SaaS KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">Total de Empresas</p>
            <Building2 className="h-4 w-4 text-[#092B59] dark:text-[#60A5FA]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums">{formatNumber(kpis.total)}</p>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">Empresas Activas</p>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-600">
            {formatNumber(kpis.active)}
          </p>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">Suspendidas</p>
            <ShieldAlert className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-rose-600">
            {formatNumber(kpis.suspended)}
          </p>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">Usuarios Activos en Plataforma</p>
            <Users className="h-4 w-4 text-[#2583EB]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums">{formatNumber(kpis.totalUsers)}</p>
        </Card>
      </div>

      {query.isLoading ? (
        <TableSkeleton rows={5} columns={6} />
      ) : query.isError ? (
        <ErrorState
          error={query.error}
          title="No se pudieron cargar los tenants"
          onRetry={() => void query.refetch()}
        />
      ) : tenants.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="No hay empresas registradas"
          description="Crea la primera empresa con su Supervisor/TenantAdmin desde el botón superior."
        />
      ) : (
        <Card padding={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Empresa / RNC
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Contacto
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Plan / Cupo
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Estado
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Alta
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {tenants.map((tenant) => (
                  <tr key={tenant.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#092B59] dark:text-white">
                        {tenant.companyName || tenant.name}
                      </p>
                      <p className="font-mono text-xs text-slate-500">
                        #{tenant.id} · {tenant.taxId}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p>{tenant.companyEmail || tenant.email}</p>
                      <p className="text-xs text-slate-500">{tenant.phone || '—'}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone="info">{tenant.subscriptionPlan}</Badge>
                      <p className="mt-1 text-xs text-slate-500 tabular-nums">
                        <strong>{formatNumber(tenant.currentUsersCount ?? 0)}</strong> /{' '}
                        {formatNumber(tenant.maxUsers)} usuarios
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={tenant.isActive ? 'success' : 'danger'}>
                        {tenant.isActive ? 'Activo' : 'Suspendido'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">
                      {tenant.creationDate ? formatDate(tenant.creationDate) : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingTenant(tenant);
                            setEditPlan(tenant.subscriptionPlan || 'Enterprise');
                            setEditMaxUsers(tenant.maxUsers);
                          }}
                          leftIcon={<Pencil className="h-3.5 w-3.5" />}
                        >
                          Plan / Cupo
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          isLoading={statusMutation.isPending}
                          onClick={() => void handleToggleStatus(tenant)}
                          leftIcon={<Power className="h-3.5 w-3.5" />}
                        >
                          {tenant.isActive ? 'Suspender' : 'Activar'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Modal: Create New Tenant + Atomic Initial TenantAdmin */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Crear Nueva Empresa (Tenant)"
        description="Crea la empresa, su configuración base y su primer Supervisor/Administrador (TenantAdmin) en una transacción atómica."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button
              type="submit"
              form="create-tenant-form"
              isLoading={createMutation.isPending}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Crear Empresa y TenantAdmin
            </Button>
          </>
        }
      >
        <form id="create-tenant-form" onSubmit={handleCreateTenant} className="space-y-5">
          {serverError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {serverError}
            </div>
          )}

          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              1. Datos de la Empresa
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="t-name" label="Nombre comercial" required>
                <Input
                  id="t-name"
                  placeholder="Ej. Cobros del Caribe SRL"
                  value={form.companyName}
                  onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                />
              </FormField>
              <FormField id="t-tax" label="RNC / TaxId (único)" required>
                <Input
                  id="t-tax"
                  placeholder="Ej. 131-99887-1"
                  value={form.taxId}
                  onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                />
              </FormField>
              <FormField id="t-email" label="Correo corporativo" required>
                <Input
                  id="t-email"
                  type="email"
                  placeholder="contacto@empresa.com"
                  value={form.companyEmail}
                  onChange={(e) => setForm({ ...form, companyEmail: e.target.value })}
                />
              </FormField>
              <FormField id="t-phone" label="Teléfono">
                <Input
                  id="t-phone"
                  placeholder="809-555-0199"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </FormField>
              <FormField id="t-plan" label="Plan de suscripción">
                <Select
                  id="t-plan"
                  value={form.subscriptionPlan}
                  onChange={(e) => setForm({ ...form, subscriptionPlan: e.target.value })}
                >
                  <option value="Basic">Basic</option>
                  <option value="Professional">Professional</option>
                  <option value="Enterprise">Enterprise</option>
                </Select>
              </FormField>
              <FormField id="t-max" label="Límite de usuarios (MaxUsers)" required>
                <Input
                  id="t-max"
                  type="number"
                  min={1}
                  value={form.maxUsers}
                  onChange={(e) => setForm({ ...form, maxUsers: Number(e.target.value) })}
                />
              </FormField>
              <FormField id="t-tz" label="Zona horaria" className="sm:col-span-2">
                <Input
                  id="t-tz"
                  value={form.timeZone}
                  onChange={(e) => setForm({ ...form, timeZone: e.target.value })}
                />
              </FormField>
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              2. Primer Administrador / Supervisor (TenantAdmin)
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="ta-name" label="Nombre completo" required>
                <Input
                  id="ta-name"
                  placeholder="Ej. María Rodríguez"
                  value={form.adminFullName}
                  onChange={(e) => setForm({ ...form, adminFullName: e.target.value })}
                />
              </FormField>
              <FormField id="ta-user" label="Usuario (username)" required>
                <Input
                  id="ta-user"
                  placeholder="ej. maria.admin"
                  value={form.adminUsername}
                  onChange={(e) => setForm({ ...form, adminUsername: e.target.value })}
                />
              </FormField>
              <FormField id="ta-email" label="Correo del administrador" required>
                <Input
                  id="ta-email"
                  type="email"
                  placeholder="maria@empresa.com"
                  value={form.adminEmail}
                  onChange={(e) => setForm({ ...form, adminEmail: e.target.value })}
                />
              </FormField>
              <FormField id="ta-pass" label="Contraseña temporal (mín. 8 chars)" required>
                <Input
                  id="ta-pass"
                  type="password"
                  placeholder="••••••••"
                  value={form.adminPassword}
                  onChange={(e) => setForm({ ...form, adminPassword: e.target.value })}
                />
              </FormField>
            </div>
          </div>
        </form>
      </Modal>

      {/* Modal: Edit Plan & MaxUsers */}
      <Modal
        open={Boolean(editingTenant)}
        onClose={() => setEditingTenant(null)}
        title={`Editar Plan y Cupo · ${editingTenant?.companyName || editingTenant?.name || ''}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditingTenant(null)}>
              Cancelar
            </Button>
            <Button onClick={() => void handleSaveLimits()} isLoading={limitsMutation.isPending}>
              Guardar cambios
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <FormField id="edit-plan" label="Plan">
            <Select
              id="edit-plan"
              value={editPlan}
              onChange={(e) => setEditPlan(e.target.value)}
            >
              <option value="Basic">Basic</option>
              <option value="Professional">Professional</option>
              <option value="Enterprise">Enterprise</option>
            </Select>
          </FormField>
          <FormField id="edit-max-users" label="Límite máximo de usuarios (MaxUsers)">
            <Input
              id="edit-max-users"
              type="number"
              min={1}
              value={editMaxUsers}
              onChange={(e) => setEditMaxUsers(Number(e.target.value))}
            />
          </FormField>
        </div>
      </Modal>
    </div>
  );
}
