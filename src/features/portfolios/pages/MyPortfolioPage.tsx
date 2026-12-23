import { useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  PhoneCall,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  PORTFOLIO_ACCOUNT_STATUS_OPTIONS,
  PORTFOLIO_COLLECTION_TYPE_LABELS,
  PORTFOLIO_COLLECTION_TYPE_OPTIONS,
} from '@/types/enums';
import { formatCurrency, formatDate, formatNumber } from '@/utils/formatters';
import { useDebounce } from '@/hooks/useDebounce';
import { Badge, PortfolioAccountStatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import {
  CardSkeleton,
  EmptyState,
  ErrorState,
  PageHeader,
  TableSkeleton,
} from '@/components/common/States';
import { Input, Select } from '@/components/forms/FormFields';
import { Pagination } from '@/components/tables/Pagination';
import { LogAccountActionModal } from '@/features/portfolios/components/LogAccountActionModal';
import {
  useMyPortfolioAssignments,
  useMyPortfolioSummary,
} from '@/features/portfolios/hooks';
import type { PortfolioAccountDto } from '@/features/portfolios/types';

export function MyPortfolioPage() {
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [activeAccount, setActiveAccount] = useState<PortfolioAccountDto | null>(null);

  const debouncedSearch = useDebounce(search, 300);

  const summaryQuery = useMyPortfolioSummary();
  const assignmentsQuery = useMyPortfolioAssignments({
    pageNumber,
    pageSize,
    search: debouncedSearch || undefined,
  });

  const filteredAssignments = useMemo(() => {
    const items = assignmentsQuery.data?.items ?? [];
    return items.filter((acc) => {
      if (statusFilter && acc.status !== Number(statusFilter)) return false;
      if (typeFilter && acc.collectionType !== Number(typeFilter)) return false;
      return true;
    });
  }, [assignmentsQuery.data?.items, statusFilter, typeFilter]);

  const summary = summaryQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mi Cartera Asignada"
        description="Cola diaria de cuentas asignadas para cobro compulsivo, tarjetas de crédito y acuerdos de pago."
        actions={
          <Button
            variant="outline"
            onClick={() => {
              void summaryQuery.refetch();
              void assignmentsQuery.refetch();
            }}
            isLoading={summaryQuery.isFetching || assignmentsQuery.isFetching}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            Actualizar
          </Button>
        }
      />

      {summaryQuery.isLoading ? (
        <CardSkeleton count={4} />
      ) : summary ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-500">Cuentas Asignadas</p>
              <Briefcase className="h-4 w-4 text-[#002F6C] dark:text-[#0098A6]" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums">
              {formatNumber(summary.totalAssigned)}
            </p>
            <p className="mt-1 text-xs text-amber-600">
              Pendientes por contactar: <strong>{formatNumber(summary.pendingCount)}</strong>
            </p>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-500">Deuda en Mi Cartera</p>
              <Clock className="h-4 w-4 text-[#F2A900]" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums">
              {formatCurrency(summary.totalAssignedDebt)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Promesas activas: <strong>{formatNumber(summary.promiseToPayCount)}</strong>
            </p>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-500">Recuperado</p>
              <CheckCircle2 className="h-4 w-4 text-[#0098A6]" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#0098A6]">
              {formatCurrency(summary.recoveredAmount)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Cuentas pagadas: <strong>{formatNumber(summary.paidCount)}</strong>
            </p>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-500">Gestiones Hoy</p>
              <PhoneCall className="h-4 w-4 text-[#CE1126]" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums">
              {formatNumber(summary.actionsToday)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Contactadas totales: <strong>{formatNumber(summary.contactedCount)}</strong>
            </p>
          </Card>
        </div>
      ) : null}

      <Card>
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              aria-label="Buscar en mi cartera"
              placeholder="Buscar por deudor, cédula, teléfono o cuenta..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageNumber(1);
              }}
              className="pl-9"
            />
          </div>

          <div className="md:col-span-4">
            <Select
              aria-label="Filtrar por tipo de cobro"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPageNumber(1);
              }}
            >
              <option value="">Todos los tipos de cartera</option>
              {PORTFOLIO_COLLECTION_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-3">
            <Select
              aria-label="Filtrar por estado"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPageNumber(1);
              }}
            >
              <option value="">Todos los estados</option>
              {PORTFOLIO_ACCOUNT_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      {assignmentsQuery.isLoading ? (
        <TableSkeleton rows={6} columns={6} />
      ) : assignmentsQuery.isError ? (
        <ErrorState
          error={assignmentsQuery.error}
          title="No se pudo cargar tu cartera asignada"
          onRetry={() => void assignmentsQuery.refetch()}
        />
      ) : filteredAssignments.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-6 w-6" />}
          title="Sin cuentas asignadas en esta vista"
          description="Cuando un administrador te asigne una cartera o ajustes los filtros, tus cuentas aparecerán aquí."
        />
      ) : (
        <Card padding={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Deudor / Contacto
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Banco / Cartera
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Deuda / Mora
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Estado / Promesa
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Acción
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredAssignments.map((account) => (
                  <tr key={account.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {account.debtorName}
                      </p>
                      <p className="font-mono text-xs text-slate-500">
                        {account.documentNumber} · {account.phone}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="flex items-center gap-1.5 font-medium">
                        <Building2 className="h-3.5 w-3.5 text-slate-400" />
                        {account.sourceEntity}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge tone="neutral">
                          {PORTFOLIO_COLLECTION_TYPE_LABELS[account.collectionType]}
                        </Badge>
                        <span className="font-mono text-xs text-slate-400">
                          {account.externalAccountNumber}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      <p className="font-bold text-slate-900 dark:text-white">
                        {formatCurrency(account.totalDebt)}
                      </p>
                      <p className="text-xs font-medium text-[#CE1126]">
                        {account.daysPastDue} días de atraso
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <PortfolioAccountStatusBadge status={account.status} />
                      {account.nextPromiseDate && (
                        <p className="mt-1 text-xs text-[#0098A6] tabular-nums">
                          Promesa: {formatCurrency(account.nextPromiseAmount)} (
                          {formatDate(account.nextPromiseDate)})
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Button
                        size="sm"
                        onClick={() => setActiveAccount(account)}
                        leftIcon={<PhoneCall className="h-3.5 w-3.5" />}
                      >
                        Gestionar
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {assignmentsQuery.data && (
            <Pagination
              pageNumber={assignmentsQuery.data.pageNumber}
              pageSize={assignmentsQuery.data.pageSize}
              totalCount={assignmentsQuery.data.totalCount}
              totalPages={assignmentsQuery.data.totalPages}
              onPageChange={setPageNumber}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPageNumber(1);
              }}
            />
          )}
        </Card>
      )}

      <LogAccountActionModal
        open={Boolean(activeAccount)}
        onClose={() => setActiveAccount(null)}
        account={activeAccount}
      />
    </div>
  );
}
