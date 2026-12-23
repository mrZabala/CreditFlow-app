import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowDownAZ,
  ArrowUpAZ,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserSearch,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { SecurityPolicies } from '@/config/permissions';
import { isApiError } from '@/lib/errorNormalizer';
import { RISK_LEVEL_OPTIONS, RiskLevel } from '@/types/enums';
import { formatCurrency } from '@/utils/formatters';
import { useDebounce } from '@/hooks/useDebounce';
import { Badge, RiskLevelBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState, ErrorState, PageHeader, TableSkeleton } from '@/components/common/States';
import { Input, Select } from '@/components/forms/FormFields';
import { ConfirmDialog } from '@/components/modals/Modal';
import { Pagination } from '@/components/tables/Pagination';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { clientsApi } from '@/features/clients/api';
import { ClientFormModal } from '@/features/clients/components/ClientFormModal';
import { useClientsPaged, useDeleteClient } from '@/features/clients/hooks';
import type { ClientDto } from '@/features/clients/types';

export function ClientsListPage() {
  const navigate = useNavigate();
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [sortDescending, setSortDescending] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [riskFilter, setRiskFilter] = useState<string>('all');
  const [docLookup, setDocLookup] = useState('');
  const [docSearching, setDocSearching] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientDto | null>(null);
  const [deletingClient, setDeletingClient] = useState<ClientDto | null>(null);

  const debouncedSearch = useDebounce(search, 300);

  const query = useClientsPaged({
    pageNumber,
    pageSize,
    search: debouncedSearch || undefined,
    sortBy: 'fullName',
    sortDescending,
  });

  const deleteMutation = useDeleteClient();

  const filteredItems = useMemo(() => {
    const items = query.data?.items ?? [];
    return items.filter((client) => {
      if (statusFilter === 'active' && !client.active) return false;
      if (statusFilter === 'inactive' && client.active) return false;
      if (riskFilter !== 'all' && client.riskLevel !== Number(riskFilter)) return false;
      return true;
    });
  }, [query.data?.items, statusFilter, riskFilter]);

  const handleOpenCreate = () => {
    setEditingClient(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (client: ClientDto) => {
    setEditingClient(client);
    setFormOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingClient) return;
    try {
      await deleteMutation.mutateAsync(deletingClient.id);
      toast.success(`Cliente "${deletingClient.fullName}" eliminado.`);
      setDeletingClient(null);
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo eliminar el cliente.');
    }
  };

  const handleDocumentLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docLookup.trim()) return;
    setDocSearching(true);
    try {
      const found = await clientsApi.getByDocument(docLookup);
      navigate(`/clients/${found.id}`);
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se encontró un cliente con ese documento.');
    } finally {
      setDocSearching(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clientes"
        description="Directorio de cartera de clientes, límites crediticios y niveles de riesgo."
        actions={
          <RequirePermission permission={SecurityPolicies.CanManageCredits}>
            <Button onClick={handleOpenCreate} leftIcon={<Plus className="h-4 w-4" />}>
              Nuevo cliente
            </Button>
          </RequirePermission>
        }
      />

      {/* Filter bar */}
      <Card>
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              aria-label="Buscar clientes"
              placeholder="Buscar por nombre, documento o correo..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageNumber(1);
              }}
              className="pl-9"
            />
          </div>

          <div className="md:col-span-2">
            <Select
              aria-label="Filtrar por estado"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
            >
              <option value="all">Todos los estados</option>
              <option value="active">Activos</option>
              <option value="inactive">Inactivos</option>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              aria-label="Filtrar por nivel de riesgo"
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
            >
              <option value="all">Todo riesgo</option>
              {RISK_LEVEL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-1">
            <Button
              variant="outline"
              className="w-full"
              title="Cambiar orden por nombre"
              onClick={() => setSortDescending((v) => !v)}
            >
              {sortDescending ? <ArrowUpAZ className="h-4 w-4" /> : <ArrowDownAZ className="h-4 w-4" />}
            </Button>
          </div>

          <form onSubmit={handleDocumentLookup} className="flex gap-2 md:col-span-3">
            <Input
              aria-label="Buscar exacto por documento"
              placeholder="Consulta exacta por cédula..."
              value={docLookup}
              onChange={(e) => setDocLookup(e.target.value)}
            />
            <Button
              type="submit"
              variant="secondary"
              size="md"
              isLoading={docSearching}
              title="Buscar por documento exacto"
            >
              <UserSearch className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </Card>

      {/* Content */}
      {query.isLoading ? (
        <TableSkeleton rows={6} columns={6} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No se encontraron clientes"
          description="Ajusta los filtros de búsqueda o registra un nuevo cliente en el sistema."
          action={
            <RequirePermission permission={SecurityPolicies.CanManageCredits}>
              <Button onClick={handleOpenCreate} leftIcon={<Plus className="h-4 w-4" />}>
                Crear cliente
              </Button>
            </RequirePermission>
          }
        />
      ) : (
        <Card padding={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Cliente
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Documento
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Contacto
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Límite Crédito
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Riesgo / Estado
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredItems.map((client) => (
                  <tr
                    key={client.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-4 py-3.5">
                      <Link
                        to={`/clients/${client.id}`}
                        className="font-semibold text-slate-900 hover:text-emerald-600 dark:text-white dark:hover:text-emerald-400"
                      >
                        {client.fullName}
                      </Link>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                        {client.address}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-700 dark:text-slate-300">
                      {client.documentNumber}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-slate-700 dark:text-slate-200">{client.email}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{client.phone}</p>
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(client.creditLimit)}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Ingresos: {formatCurrency(client.monthlyIncome)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <RiskLevelBadge level={client.riskLevel as RiskLevel} />
                        <Badge tone={client.active ? 'success' : 'neutral'}>
                          {client.active ? 'Activo' : 'Inactivo'}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          to={`/clients/${client.id}`}
                          aria-label={`Ver detalle de ${client.fullName}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>

                        <RequirePermission permission={SecurityPolicies.CanManageCredits}>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(client)}
                            aria-label={`Editar ${client.fullName}`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-600 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        </RequirePermission>

                        <RequirePermission permission={SecurityPolicies.AdminOnly}>
                          <button
                            type="button"
                            onClick={() => setDeletingClient(client)}
                            aria-label={`Eliminar ${client.fullName}`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </RequirePermission>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {query.data && (
            <Pagination
              pageNumber={query.data.pageNumber}
              pageSize={query.data.pageSize}
              totalCount={query.data.totalCount}
              totalPages={query.data.totalPages}
              onPageChange={setPageNumber}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPageNumber(1);
              }}
            />
          )}
        </Card>
      )}

      <ClientFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        client={editingClient}
      />

      <ConfirmDialog
        open={Boolean(deletingClient)}
        onClose={() => setDeletingClient(null)}
        onConfirm={() => void handleConfirmDelete()}
        isLoading={deleteMutation.isPending}
        title="Eliminar cliente"
        description={`¿Confirmas que deseas eliminar a "${deletingClient?.fullName ?? ''}"? El backend rechazará la eliminación si el cliente tiene préstamos activos.`}
        confirmLabel="Eliminar cliente"
      />
    </div>
  );
}
