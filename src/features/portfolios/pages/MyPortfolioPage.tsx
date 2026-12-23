import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  PhoneCall,
  Play,
  RefreshCw,
  Search,
} from 'lucide-react';
import { SecurityPolicies } from '@/config/permissions';
import {
  COLLECTION_CHANNEL_LABELS,
  PORTFOLIO_ACCOUNT_STATUS_OPTIONS,
  PORTFOLIO_COLLECTION_TYPE_LABELS,
  PORTFOLIO_COLLECTION_TYPE_OPTIONS,
  PortfolioAccountStatus,
} from '@/types/enums';
import { formatCurrency, formatDate, formatDateTime, formatNumber } from '@/utils/formatters';
import { useDebounce } from '@/hooks/useDebounce';
import { Can } from '@/components/Can';
import { Badge, CollectionOutcomeBadge, PortfolioAccountStatusBadge } from '@/components/common/Badge';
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
import { useOverduePromises } from '@/features/collections/hooks';
import { CreatePaymentModal } from '@/features/payments/components/CreatePaymentModal';
import { getLifecycleBadgeTone } from '@/features/portfolios/components/AccountCaseBillingTabs';
import { LogAccountActionModal } from '@/features/portfolios/components/LogAccountActionModal';
import { useMyPortfolioQueue } from '@/features/portfolios/hooks';
import {
  CASE_LIFECYCLE_LABELS,
  CaseLifecycleStatus,
  type MyPortfolioQuickFilter,
  type PortfolioAccountDto,
} from '@/features/portfolios/types';

const QUICK_FILTERS: { id: MyPortfolioQuickFilter; label: string }[] = [
  { id: '', label: 'Todos los casos' },
  { id: 'new', label: 'Nuevos' },
  { id: 'in_progress', label: 'Trabajando' },
  { id: 'managed', label: 'Gestionados' },
  { id: 'in_payment', label: 'Con acuerdo / En pago' },
  { id: 'completed', label: 'Completados' },
  { id: 'written_off', label: 'Castigados' },
  { id: 'returned', label: 'Devueltos (Solo lectura)' },
];

export function MyPortfolioPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'portfolios' | 'loan_promises'>('portfolios');
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [search, setSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState<MyPortfolioQuickFilter>('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [activeAccountId, setActiveAccountId] = useState<number | null>(() => {
    const param = Number(searchParams.get('accountId'));
    return Number.isInteger(param) && param > 0 ? param : null;
  });
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);

  useEffect(() => {
    const param = Number(searchParams.get('accountId'));
    if (Number.isInteger(param) && param > 0) {
      setActiveAccountId(param);
    }
  }, [searchParams]);

  const debouncedSearch = useDebounce(search, 300);

  const queueQuery = useMyPortfolioQueue({
    pageNumber,
    pageSize,
    search: debouncedSearch || undefined,
    status: statusFilter ? (Number(statusFilter) as PortfolioAccountStatus) : undefined,
    quickFilter: quickFilter || undefined,
  });

  const overduePromisesQuery = useOverduePromises();

  const filteredAssignments = useMemo(() => {
    const items = queueQuery.data?.accounts.items ?? [];
    if (!typeFilter) return items;
    return items.filter((acc) => acc.collectionType === Number(typeFilter));
  }, [queueQuery.data?.accounts.items, typeFilter]);

  const activeIndex = useMemo(
    () => filteredAssignments.findIndex((acc) => acc.id === activeAccountId),
    [filteredAssignments, activeAccountId],
  );
  const activeAccount: PortfolioAccountDto | null =
    activeIndex >= 0 ? (filteredAssignments[activeIndex] ?? null) : null;
  const hasNextAccount = activeIndex >= 0 && activeIndex < filteredAssignments.length - 1;

  const handleStartQuickQueue = () => {
    const first = filteredAssignments[0];
    if (first) {
      setActiveAccountId(first.id);
    }
  };

  const handleSaveAndNext = () => {
    const nextItem = hasNextAccount ? filteredAssignments[activeIndex + 1] : undefined;
    if (nextItem) {
      setActiveAccountId(nextItem.id);
    } else {
      setActiveAccountId(null);
    }
  };

  const summary = queueQuery.data?.summary;
  const loanPromises = overduePromisesQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mi Cartera · Cola Unificada de Cobros"
        description="Cuentas priorizadas automáticamente (promesas vencidas/hoy → mayor atraso y saldo) con gestión en 1 clic."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {activeTab === 'portfolios' && filteredAssignments.length > 0 && (
              <Button onClick={handleStartQuickQueue} leftIcon={<Play className="h-4 w-4" />}>
                Iniciar Cola Rápida
              </Button>
            )}
            <Can permission={SecurityPolicies.CanRegisterPayments}>
              <Button
                variant="outline"
                onClick={() => setPaymentModalOpen(true)}
                leftIcon={<CreditCard className="h-4 w-4" />}
              >
                Registrar Pago
              </Button>
            </Can>
            <Button
              variant="outline"
              onClick={() => {
                void queueQuery.refetch();
                void overduePromisesQuery.refetch();
              }}
              isLoading={queueQuery.isFetching || overduePromisesQuery.isFetching}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              Actualizar
            </Button>
          </div>
        }
      />

      {queueQuery.isLoading ? (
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
              Sin contactar: <strong>{formatNumber(summary.uncontactedCount ?? summary.pendingCount)}</strong>
            </p>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-500">Promesas Vencidas / Hoy</p>
              <AlertTriangle className="h-4 w-4 text-[#CE1126]" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#CE1126]">
              {formatNumber((summary.overduePromisesCount ?? 0) + (summary.promisesTodayCount ?? 0))}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Promesas activas totales: <strong>{formatNumber(summary.promiseToPayCount)}</strong>
            </p>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-500">Recuperado / Deuda</p>
              <CheckCircle2 className="h-4 w-4 text-[#0098A6]" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#0098A6]">
              {formatCurrency(summary.recoveredAmount, summary.currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Deuda asignada: <strong>{formatCurrency(summary.totalAssignedDebt, summary.currency)}</strong>
            </p>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-500">Gestiones Hoy</p>
              <Clock className="h-4 w-4 text-[#F2A900]" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums">
              {formatNumber(summary.actionsToday)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Pagadas: <strong>{formatNumber(summary.paidCount)}</strong> · Contactadas:{' '}
              <strong>{formatNumber(summary.contactedCount)}</strong>
            </p>
          </Card>
        </div>
      ) : null}

      {/* Unified Agent Tabs: External Portfolios + Loan Overdue Promises */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('portfolios')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
            activeTab === 'portfolios'
              ? 'bg-[#092B59] text-white dark:bg-[#2583EB]'
              : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <Briefcase className="h-4 w-4" />
          Carteras Externas
          {summary && <Badge tone="info">{summary.totalAssigned}</Badge>}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('loan_promises')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
            activeTab === 'loan_promises'
              ? 'bg-[#092B59] text-white dark:bg-[#2583EB]'
              : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <PhoneCall className="h-4 w-4" />
          Promesas Vencidas (Préstamos)
          {loanPromises.length > 0 && <Badge tone="danger">{loanPromises.length}</Badge>}
        </button>
      </div>

      {activeTab === 'portfolios' ? (
        <>
          <Card>
            <div className="space-y-3">
              {/* Quick Priority Filter Pills */}
              <div className="flex flex-wrap gap-2">
                {QUICK_FILTERS.map((pill) => (
                  <button
                    key={pill.id || 'all'}
                    type="button"
                    onClick={() => {
                      setQuickFilter(pill.id);
                      setPageNumber(1);
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                      quickFilter === pill.id
                        ? 'bg-[#2583EB] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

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
            </div>
          </Card>

          {queueQuery.isLoading ? (
            <TableSkeleton rows={6} columns={5} />
          ) : queueQuery.isError ? (
            <ErrorState
              error={queueQuery.error}
              title="No se pudo cargar tu cartera asignada"
              onRetry={() => void queueQuery.refetch()}
            />
          ) : filteredAssignments.length === 0 ? (
            <EmptyState
              icon={<Briefcase className="h-6 w-6" />}
              title="Sin cuentas en esta vista"
              description="Cuando un administrador te asigne una cartera o ajustes los filtros, tus cuentas priorizadas aparecerán aquí."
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
                            <span className="font-mono text-[11px] text-slate-400">
                              {account.externalAccountNumber}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums">
                          <p className="font-bold text-slate-900 dark:text-white">
                            {formatCurrency(
                              account.remainingBalance ?? account.totalDebt,
                              account.currency,
                            )}
                          </p>
                          {(account.paidAmount ?? 0) > 0 && (
                            <p className="text-[11px] font-medium text-emerald-600">
                              Abonado: {formatCurrency(account.paidAmount ?? 0, account.currency)}
                            </p>
                          )}
                          <p className="text-xs font-semibold text-[#CE1126]">
                            {account.daysPastDue} días atraso
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone={getLifecycleBadgeTone(account.lifecycleStatus)}>
                              {CASE_LIFECYCLE_LABELS[account.lifecycleStatus ?? CaseLifecycleStatus.New]}
                            </Badge>
                            <PortfolioAccountStatusBadge status={account.status} />
                            {account.hasActivePaymentPlan && (
                              <Badge tone="info">Plan activo</Badge>
                            )}
                          </div>
                          {account.nextPlanDueDate ? (
                            <p className="mt-1 text-xs text-[#092B59] dark:text-[#60A5FA] font-medium">
                              Próx. cuota: {formatDate(account.nextPlanDueDate)}
                              {account.nextPlanInstallmentAmount
                                ? ` · ${formatCurrency(account.nextPlanInstallmentAmount, account.currency)}`
                                : ''}
                            </p>
                          ) : account.nextPromiseDate ? (
                            <p className="mt-1 text-xs text-slate-500">
                              Promesa: {formatDate(account.nextPromiseDate)}
                              {account.nextPromiseAmount
                                ? ` · ${formatCurrency(account.nextPromiseAmount, account.currency)}`
                                : ''}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <Button
                            size="sm"
                            onClick={() => setActiveAccountId(account.id)}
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

              {queueQuery.data && (
                <Pagination
                  pageNumber={queueQuery.data.accounts.pageNumber}
                  pageSize={queueQuery.data.accounts.pageSize}
                  totalCount={queueQuery.data.accounts.totalCount}
                  totalPages={queueQuery.data.accounts.totalPages}
                  onPageChange={setPageNumber}
                  onPageSizeChange={(next) => {
                    setPageSize(next);
                    setPageNumber(1);
                  }}
                />
              )}
            </Card>
          )}
        </>
      ) : overduePromisesQuery.isLoading ? (
        <TableSkeleton rows={5} columns={5} />
      ) : loanPromises.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-6 w-6" />}
          title="Sin promesas de préstamos vencidas"
          description="No tienes compromisos vencidos pendientes de seguimiento en préstamos internos."
        />
      ) : (
        <Card padding={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Préstamo
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Canal / Resultado
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Fecha Promesa
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Monto Prometido
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Notas
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loanPromises.map((promise) => (
                  <tr key={promise.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-semibold">Préstamo #{promise.loanId}</td>
                    <td className="px-4 py-3">
                      <p className="text-xs text-slate-500">
                        {COLLECTION_CHANNEL_LABELS[promise.channel]}
                      </p>
                      <CollectionOutcomeBadge outcome={promise.outcome} />
                    </td>
                    <td className="px-4 py-3 text-rose-600 font-semibold">
                      {promise.promiseDate ? formatDateTime(promise.promiseDate) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {promise.promisedAmount ? formatCurrency(promise.promisedAmount) : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {promise.notes || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <LogAccountActionModal
        open={Boolean(activeAccount)}
        onClose={() => {
          setActiveAccountId(null);
          if (searchParams.has('accountId')) {
            searchParams.delete('accountId');
            setSearchParams(searchParams, { replace: true });
          }
        }}
        account={activeAccount}
        hasNext={hasNextAccount}
        onSaveAndNext={handleSaveAndNext}
        maxCollectorDiscountPct={summary?.collectorMaxDiscountPercentage ?? 15}
      />

      <CreatePaymentModal open={paymentModalOpen} onClose={() => setPaymentModalOpen(false)} />
    </div>
  );
}
