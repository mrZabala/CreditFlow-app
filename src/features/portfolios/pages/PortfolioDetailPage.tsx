import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, RefreshCw, Search, Split, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { SecurityPolicies } from '@/config/permissions';
import { isApiError } from '@/lib/errorNormalizer';
import {
  PORTFOLIO_ACCOUNT_STATUS_OPTIONS,
  PORTFOLIO_COLLECTION_TYPE_LABELS,
} from '@/types/enums';
import { formatCurrency, formatNumber } from '@/utils/formatters';
import { useDebounce } from '@/hooks/useDebounce';
import {
  Badge,
  PortfolioAccountStatusBadge,
  PortfolioBatchStatusBadge,
} from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import {
  CardSkeleton,
  EmptyState,
  ErrorState,
  PageHeader,
  TableSkeleton,
} from '@/components/common/States';
import { Input, Select } from '@/components/forms/FormFields';
import { Pagination } from '@/components/tables/Pagination';
import { Can } from '@/components/Can';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { AssignPortfolioModal } from '@/features/portfolios/components/AssignPortfolioModal';
import { useCollectorsList } from '@/features/users/hooks';
import {
  useBulkReassignAccounts,
  usePortfolioBatchAccounts,
  usePortfolioBatchDetail,
} from '@/features/portfolios/hooks';

export function PortfolioDetailPage() {
  const { id } = useParams();
  const batchId = Number(id);

  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedAccountIds, setSelectedAccountIds] = useState<number[]>([]);
  const [targetCollectorId, setTargetCollectorId] = useState<number>(0);

  const debouncedSearch = useDebounce(search, 300);

  const batchQuery = usePortfolioBatchDetail(batchId);
  const accountsQuery = usePortfolioBatchAccounts(batchId, {
    pageNumber,
    pageSize,
    search: debouncedSearch || undefined,
  });
  const collectorsQuery = useCollectorsList(true);
  const bulkReassignMutation = useBulkReassignAccounts();

  const toggleSelectAccount = (accountId: number) => {
    setSelectedAccountIds((prev) =>
      prev.includes(accountId) ? prev.filter((item) => item !== accountId) : [...prev, accountId],
    );
  };

  const handleBulkReassign = async () => {
    if (selectedAccountIds.length === 0 || !targetCollectorId) {
      toast.error('Selecciona al menos un caso y el gestor destino.');
      return;
    }
    try {
      const res = await bulkReassignMutation.mutateAsync({
        accountIds: selectedAccountIds,
        collectorId: targetCollectorId,
      });
      toast.success(`${res.reassignedCount} caso(s) asignado(s)/reasignado(s) correctamente.`);
      setSelectedAccountIds([]);
      setTargetCollectorId(0);
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudieron reasignar los casos.');
    }
  };

  const filteredAccounts = useMemo(() => {
    const items = accountsQuery.data?.items ?? [];
    if (!statusFilter) return items;
    return items.filter((a) => a.status === Number(statusFilter));
  }, [accountsQuery.data?.items, statusFilter]);

  if (batchQuery.isLoading) {
    return (
      <div className="space-y-6">
        <CardSkeleton count={4} />
        <TableSkeleton rows={6} columns={5} />
      </div>
    );
  }

  if (batchQuery.isError || !batchQuery.data) {
    return (
      <ErrorState
        error={batchQuery.error}
        title="No se pudo cargar la cartera"
        onRetry={() => void batchQuery.refetch()}
      />
    );
  }

  const batch = batchQuery.data;

  return (
    <div className="space-y-6">
      <div>
        <Link to="/portfolios">
          <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />}>
            Volver a carteras
          </Button>
        </Link>
      </div>

      <PageHeader
        title={batch.name}
        description={`${batch.sourceEntity} · ${PORTFOLIO_COLLECTION_TYPE_LABELS[batch.collectionType]} · ${batch.batchCode}`}
        actions={
          <>
            <PortfolioBatchStatusBadge status={batch.status} />
            <RequirePermission permission={SecurityPolicies.CanManagePortfolios}>
              <Button onClick={() => setAssignOpen(true)} leftIcon={<Split className="h-4 w-4" />}>
                Dividir / Asignar gestores
              </Button>
            </RequirePermission>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-xs text-slate-500">Registros válidos</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums">{formatNumber(batch.validRecords)}</p>
          <p className="text-xs text-slate-400">
            Asignados: {formatNumber(batch.assignedRecords)} · Pendientes:{' '}
            {formatNumber(batch.unassignedRecords)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">Deuda total ({batch.currency ?? 'DOP'})</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums">
            {formatCurrency(batch.totalDebtAmount, batch.currency)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">Monto recuperado</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#2583EB]">
            {formatCurrency(batch.recoveredAmount, batch.currency)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">Archivo fuente</p>
          <p className="mt-1.5 truncate text-sm font-semibold">{batch.fileName}</p>
          <p className="text-xs text-slate-400">Importado por {batch.importedBy}</p>
        </Card>
      </div>

      {batch.collectorDistribution && batch.collectorDistribution.length > 0 && (
        <Card>
          <CardHeader
            title="Distribución por Gestor (Collector)"
            description="Avance de gestión y recuperación por gestor asignado"
          />
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm tabular-nums dark:divide-slate-800">
              <thead>
                <tr>
                  <th className="py-2 text-left text-xs font-semibold text-slate-500">Gestor</th>
                  <th className="py-2 text-right text-xs font-semibold text-slate-500">Asignadas</th>
                  <th className="py-2 text-right text-xs font-semibold text-slate-500">
                    Contactadas
                  </th>
                  <th className="py-2 text-right text-xs font-semibold text-slate-500">Pagadas</th>
                  <th className="py-2 text-right text-xs font-semibold text-slate-500">
                    Deuda Asignada
                  </th>
                  <th className="py-2 text-right text-xs font-semibold text-slate-500">
                    Recuperado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {batch.collectorDistribution.map((dist) => (
                  <tr key={dist.collectorId}>
                    <td className="py-2.5 font-semibold">
                      {dist.collectorName}{' '}
                      <span className="text-xs font-normal text-slate-400">
                        @{dist.collectorUsername}
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-semibold">
                      {formatNumber(dist.assignedAccounts)}
                    </td>
                    <td className="py-2.5 text-right">{formatNumber(dist.contactedAccounts)}</td>
                    <td className="py-2.5 text-right text-emerald-600">
                      {formatNumber(dist.paidAccounts)}
                    </td>
                    <td className="py-2.5 text-right">
                      {formatCurrency(dist.assignedDebt, batch.currency)}
                    </td>
                    <td className="py-2.5 text-right font-semibold text-[#2583EB]">
                      {formatCurrency(dist.recoveredAmount, batch.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card>
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-7">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              aria-label="Buscar cuentas del lote"
              placeholder="Buscar por deudor, cédula, cuenta o teléfono..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageNumber(1);
              }}
              className="pl-10"
            />
          </div>

          <div className="md:col-span-4">
            <Select
              aria-label="Filtrar por estado de cuenta"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">Todos los estados</option>
              {PORTFOLIO_ACCOUNT_STATUS_OPTIONS.map((opt) => (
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
              onClick={() => void accountsQuery.refetch()}
              title="Refrescar"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card>

      <Can permission={SecurityPolicies.CanManagePortfolios}>
        {selectedAccountIds.length > 0 && (
          <Card className="border-[#2583EB]/40 bg-[#EAF3FC]/50 dark:bg-[#2583EB]/10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-[#092B59] dark:text-white">
                {selectedAccountIds.length} caso(s) seleccionado(s) para asignar o reasignar
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  aria-label="Gestor destino"
                  value={targetCollectorId}
                  onChange={(e) => setTargetCollectorId(Number(e.target.value))}
                  className="w-56"
                >
                  <option value={0}>Selecciona gestor destino...</option>
                  {(collectorsQuery.data ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName} (@{c.username})
                    </option>
                  ))}
                </Select>
                <Button
                  size="sm"
                  onClick={() => void handleBulkReassign()}
                  isLoading={bulkReassignMutation.isPending}
                  disabled={!targetCollectorId}
                >
                  Asignar / Reasignar
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setSelectedAccountIds([])}>
                  Limpiar
                </Button>
              </div>
            </div>
          </Card>
        )}
      </Can>

      {accountsQuery.isLoading ? (
        <TableSkeleton rows={6} columns={5} />
      ) : accountsQuery.isError ? (
        <ErrorState error={accountsQuery.error} onRetry={() => void accountsQuery.refetch()} />
      ) : filteredAccounts.length === 0 ? (
        <EmptyState title="No se encontraron cuentas en este lote" />
      ) : (
        <Card padding={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60">
                <tr>
                  <th className="w-10 px-3 py-3 text-center">
                    <input
                      type="checkbox"
                      aria-label="Seleccionar todos los casos visibles"
                      checked={
                        filteredAccounts.length > 0 &&
                        filteredAccounts.every((a) => selectedAccountIds.includes(a.id))
                      }
                      onChange={(e) =>
                        setSelectedAccountIds(
                          e.target.checked ? filteredAccounts.map((a) => a.id) : [],
                        )
                      }
                      className="h-4 w-4 rounded border-slate-300 text-[#092B59]"
                    />
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Deudor / Documento
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Cuenta / Contacto
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Deuda / Atraso
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Gestor Asignado
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Estado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredAccounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        aria-label={`Seleccionar ${acc.debtorName}`}
                        checked={selectedAccountIds.includes(acc.id)}
                        onChange={() => toggleSelectAccount(acc.id)}
                        className="h-4 w-4 rounded border-slate-300 text-[#092B59]"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {acc.debtorName}
                      </p>
                      <p className="font-mono text-xs text-slate-500">{acc.documentNumber}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs">{acc.externalAccountNumber}</p>
                      <p className="text-xs text-slate-500">{acc.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      <p className="font-semibold">
                        {formatCurrency(acc.totalDebt, acc.currency ?? batch.currency)}
                      </p>
                      <p className="text-xs text-[#CE1126]">{acc.daysPastDue} días</p>
                    </td>
                    <td className="px-4 py-3">
                      {acc.assignedCollectorName ? (
                        <Badge tone="info">
                          <UserCheck className="h-3 w-3" />
                          {acc.assignedCollectorName}
                        </Badge>
                      ) : (
                        <Badge tone="warning">Sin asignar</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <PortfolioAccountStatusBadge status={acc.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {accountsQuery.data && (
            <Pagination
              pageNumber={accountsQuery.data.pageNumber}
              pageSize={accountsQuery.data.pageSize}
              totalCount={accountsQuery.data.totalCount}
              totalPages={accountsQuery.data.totalPages}
              onPageChange={setPageNumber}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPageNumber(1);
              }}
            />
          )}
        </Card>
      )}

      <AssignPortfolioModal open={assignOpen} onClose={() => setAssignOpen(false)} batch={batch} />
    </div>
  );
}
