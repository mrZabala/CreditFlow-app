import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Power, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { isApiError } from '@/lib/errorNormalizer';
import { formatDate, formatNumber } from '@/utils/formatters';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState, ErrorState, PageHeader, TableSkeleton } from '@/components/common/States';
import { tenantsApi } from '@/features/tenants/api';
import type { TenantDto } from '@/features/tenants/types';

export function TenantsManagementPage() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['tenants'],
    queryFn: ({ signal }) => tenantsApi.getAll(signal),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) =>
      tenantsApi.updateStatus(id, isActive),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tenants'] });
    },
  });

  const handleToggleStatus = async (tenant: TenantDto) => {
    try {
      await statusMutation.mutateAsync({ id: tenant.id, isActive: !tenant.isActive });
      toast.success(
        `Empresa "${tenant.companyName}" ${!tenant.isActive ? 'activada' : 'suspendida'}.`,
      );
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo actualizar el estado del tenant.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Empresas y Tenants (SuperAdmin)"
        description="Administración global de empresas suscritas en CreditFlow multi-tenant."
        actions={
          <Button
            variant="outline"
            onClick={() => void query.refetch()}
            isLoading={query.isFetching}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            Actualizar
          </Button>
        }
      />

      {query.isLoading ? (
        <TableSkeleton rows={5} columns={6} />
      ) : query.isError ? (
        <ErrorState
          error={query.error}
          title="No se pudieron cargar los tenants"
          onRetry={() => void query.refetch()}
        />
      ) : (query.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="No hay empresas registradas"
          description="Las empresas creadas desde /onboard aparecerán en este listado."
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
                    Plan / Límite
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
                {(query.data ?? []).map((tenant) => (
                  <tr key={tenant.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#092B59] dark:text-white">
                        {tenant.companyName}
                      </p>
                      <p className="font-mono text-xs text-slate-500">
                        #{tenant.id} · {tenant.taxId}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p>{tenant.companyEmail}</p>
                      <p className="text-xs text-slate-500">{tenant.phone}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone="info">{tenant.subscriptionPlan}</Badge>
                      <p className="mt-1 text-xs text-slate-500 tabular-nums">
                        Máx. {formatNumber(tenant.maxUsers)} usuarios
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={tenant.isActive ? 'success' : 'danger'}>
                        {tenant.isActive ? 'Activo' : 'Suspendido'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">
                      {formatDate(tenant.creationDate)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        isLoading={statusMutation.isPending}
                        onClick={() => void handleToggleStatus(tenant)}
                        leftIcon={<Power className="h-3.5 w-3.5" />}
                      >
                        {tenant.isActive ? 'Suspender' : 'Activar'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
