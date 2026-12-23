import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, PhoneCall, Plus } from 'lucide-react';
import { SecurityPolicies } from '@/config/permissions';
import {
  COLLECTION_CHANNEL_LABELS,
  COLLECTION_CHANNEL_OPTIONS,
  COLLECTION_OUTCOME_OPTIONS,
} from '@/types/enums';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/formatters';
import { Badge, CollectionOutcomeBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState, ErrorState, PageHeader, TableSkeleton } from '@/components/common/States';
import { Input, Select } from '@/components/forms/FormFields';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { useLoansList } from '@/features/loans/hooks';
import { CreateCollectionModal } from '@/features/collections/components/CreateCollectionModal';
import { useCollectionsByLoan, useOverduePromises } from '@/features/collections/hooks';

export function CollectionsPage() {
  const [tab, setTab] = useState<'overdue' | 'byLoan'>('overdue');
  const [selectedLoanId, setSelectedLoanId] = useState<number>(0);
  const [channelFilter, setChannelFilter] = useState<string>('');
  const [outcomeFilter, setOutcomeFilter] = useState<string>('');
  const [dateFilter, setDateFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const loansQuery = useLoansList();
  const overdueQuery = useOverduePromises();
  const byLoanQuery = useCollectionsByLoan(tab === 'byLoan' ? selectedLoanId : 0);

  const loanMap = useMemo(() => {
    const map = new Map<number, string>();
    (loansQuery.data ?? []).forEach((l) => map.set(l.id, l.loanNumber));
    return map;
  }, [loansQuery.data]);

  const filteredActions = useMemo(() => {
    const rawActions = tab === 'overdue' ? (overdueQuery.data ?? []) : (byLoanQuery.data ?? []);
    return rawActions.filter((action) => {
      if (channelFilter && action.channel !== Number(channelFilter)) return false;
      if (outcomeFilter && action.outcome !== Number(outcomeFilter)) return false;
      if (dateFilter && action.actionDate.slice(0, 10) !== dateFilter) return false;
      return true;
    });
  }, [tab, overdueQuery.data, byLoanQuery.data, channelFilter, outcomeFilter, dateFilter]);

  const isLoading =
    tab === 'overdue' ? overdueQuery.isLoading : selectedLoanId > 0 && byLoanQuery.isLoading;
  const isError = tab === 'overdue' ? overdueQuery.isError : byLoanQuery.isError;
  const currentError = tab === 'overdue' ? overdueQuery.error : byLoanQuery.error;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cobranzas y Promesas de Pago"
        description="Seguimiento de promesas vencidas, gestiones por préstamo y acuerdos de pago."
        actions={
          <RequirePermission permission={SecurityPolicies.CanManageCollections}>
            <Button onClick={() => setModalOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
              Registrar gestión
            </Button>
          </RequirePermission>
        }
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('overdue')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
            tab === 'overdue'
              ? 'bg-emerald-600 text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
          }`}
        >
          <AlertCircle className="h-4 w-4" />
          Promesas vencidas ({overdueQuery.data?.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setTab('byLoan')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
            tab === 'byLoan'
              ? 'bg-emerald-600 text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
          }`}
        >
          <PhoneCall className="h-4 w-4" />
          Gestiones por préstamo
        </button>
      </div>

      <Card>
        <div className="grid gap-3 md:grid-cols-12">
          {tab === 'byLoan' && (
            <div className="md:col-span-4">
              <Select
                aria-label="Seleccionar préstamo"
                value={selectedLoanId}
                onChange={(e) => setSelectedLoanId(Number(e.target.value))}
              >
                <option value={0}>Selecciona un préstamo...</option>
                {(loansQuery.data ?? []).map((loan) => (
                  <option key={loan.id} value={loan.id}>
                    {loan.loanNumber} — Saldo {formatCurrency(loan.remainingBalance)}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className={tab === 'byLoan' ? 'md:col-span-3' : 'md:col-span-4'}>
            <Select
              aria-label="Filtrar por resultado"
              value={outcomeFilter}
              onChange={(e) => setOutcomeFilter(e.target.value)}
            >
              <option value="">Todos los resultados</option>
              {COLLECTION_OUTCOME_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>

          <div className={tab === 'byLoan' ? 'md:col-span-3' : 'md:col-span-4'}>
            <Select
              aria-label="Filtrar por canal"
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
            >
              <option value="">Todos los canales</option>
              {COLLECTION_CHANNEL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>

          <div className={tab === 'byLoan' ? 'md:col-span-2' : 'md:col-span-4'}>
            <Input
              type="date"
              aria-label="Filtrar por fecha"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
          </div>
        </div>
      </Card>

      {tab === 'byLoan' && selectedLoanId === 0 ? (
        <EmptyState
          icon={<PhoneCall className="h-6 w-6" />}
          title="Selecciona un préstamo"
          description="Elige un préstamo arriba para consultar todo su historial de gestiones."
        />
      ) : isLoading ? (
        <TableSkeleton rows={5} columns={6} />
      ) : isError ? (
        <ErrorState
          error={currentError}
          onRetry={() => void (tab === 'overdue' ? overdueQuery.refetch() : byLoanQuery.refetch())}
        />
      ) : filteredActions.length === 0 ? (
        <EmptyState
          icon={<PhoneCall className="h-6 w-6" />}
          title={
            tab === 'overdue'
              ? 'No hay promesas vencidas pendientes'
              : 'Sin gestiones registradas para este préstamo'
          }
          description="Cuando se registren gestiones o promesas de pago aparecerán aquí."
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
                    Fecha gestión
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Canal / Resultado
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Promesa
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Notas
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredActions.map((action) => (
                  <tr key={action.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <Link
                        to={`/loans/${action.loanId}`}
                        className="font-mono text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                      >
                        {loanMap.get(action.loanId) ?? `Préstamo #${action.loanId}`}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {formatDateTime(action.actionDate)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="neutral">{COLLECTION_CHANNEL_LABELS[action.channel]}</Badge>
                        <CollectionOutcomeBadge outcome={action.outcome} />
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {action.promiseDate ? (
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {formatCurrency(action.promisedAmount)}
                          </p>
                          <p className="text-xs text-slate-500">
                            Fecha: {formatDate(action.promiseDate)}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 max-w-md text-slate-600 dark:text-slate-300">
                      {action.notes}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <CreateCollectionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        defaultLoanId={tab === 'byLoan' && selectedLoanId > 0 ? selectedLoanId : undefined}
      />
    </div>
  );
}
