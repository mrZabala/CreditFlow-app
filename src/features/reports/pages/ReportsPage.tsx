import { BarChart3, Download, RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { hasPermission, SecurityPolicies } from '@/config/permissions';
import { formatCurrency, formatNumber, formatPercent } from '@/utils/formatters';
import { Button } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import {
  CardSkeleton,
  EmptyState,
  ErrorState,
  PageHeader,
  TableSkeleton,
} from '@/components/common/States';
import { useAuth } from '@/features/auth/AuthContext';
import {
  useAgingReport,
  useCollectorPerformance,
  usePortfolioSummary,
} from '@/features/reports/hooks';

function exportCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join(
    '\n',
  );
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function ReportsPage() {
  const { user } = useAuth();
  const canViewCreditReports = hasPermission(user?.role, SecurityPolicies.CanManageCredits);

  const summaryQuery = usePortfolioSummary(canViewCreditReports);
  const agingQuery = useAgingReport(canViewCreditReports);
  const collectorQuery = useCollectorPerformance(true);

  const handleRefresh = () => {
    if (canViewCreditReports) {
      void summaryQuery.refetch();
      void agingQuery.refetch();
    }
    void collectorQuery.refetch();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reportes Financieros y Operativos"
        description="Indicadores de cartera, antigüedad de mora y desempeño de cobradores desde /api/reports."
        actions={
          <Button
            variant="outline"
            onClick={handleRefresh}
            isLoading={summaryQuery.isFetching || agingQuery.isFetching || collectorQuery.isFetching}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            Actualizar
          </Button>
        }
      />

      {canViewCreditReports && (
        <>
          {summaryQuery.isLoading ? (
            <CardSkeleton count={4} />
          ) : summaryQuery.isError ? (
            <ErrorState error={summaryQuery.error} onRetry={() => void summaryQuery.refetch()} />
          ) : summaryQuery.data ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <p className="text-xs text-slate-500">Capital Colocado</p>
                <p className="mt-2 text-2xl font-bold tabular-nums">
                  {formatCurrency(summaryQuery.data.totalCapitalPlaced)}
                </p>
              </Card>
              <Card>
                <p className="text-xs text-slate-500">Cartera Vigente</p>
                <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(summaryQuery.data.currentOutstandingBalance)}
                </p>
              </Card>
              <Card>
                <p className="text-xs text-slate-500">Total Vencido</p>
                <p className="mt-2 text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
                  {formatCurrency(summaryQuery.data.totalOverdue)}
                </p>
              </Card>
              <Card>
                <p className="text-xs text-slate-500">Total Recaudado</p>
                <p className="mt-2 text-2xl font-bold tabular-nums">
                  {formatCurrency(summaryQuery.data.totalCollected)}
                </p>
              </Card>
            </div>
          ) : null}

          <Card>
            <CardHeader
              title="Reporte de Antigüedad de Mora (Aging)"
              description="Saldo pendiente agrupado por días de vencimiento (GET /api/reports/aging)"
              action={
                agingQuery.data && agingQuery.data.length > 0 ? (
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Download className="h-3.5 w-3.5" />}
                    onClick={() =>
                      exportCsv(
                        'creditflow-aging.csv',
                        ['Tramo', 'Saldo', 'Cuotas/Préstamos'],
                        agingQuery.data.map((b) => [b.bucket, b.balance, b.loanCount]),
                      )
                    }
                  >
                    Exportar CSV
                  </Button>
                ) : undefined
              }
            />
            {agingQuery.isLoading ? (
              <TableSkeleton rows={5} columns={3} />
            ) : agingQuery.isError ? (
              <ErrorState error={agingQuery.error} onRetry={() => void agingQuery.refetch()} />
            ) : (agingQuery.data?.length ?? 0) === 0 ? (
              <EmptyState icon={<BarChart3 className="h-6 w-6" />} title="Sin datos de mora" />
            ) : (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="h-64 lg:col-span-7">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={agingQuery.data}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                      <XAxis dataKey="bucket" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip formatter={(val) => formatCurrency(Number(val))} />
                      <Bar dataKey="balance" name="Saldo" fill="#2583EB" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="overflow-x-auto lg:col-span-5">
                  <table className="min-w-full divide-y divide-slate-200 text-sm tabular-nums dark:divide-slate-800">
                    <thead>
                      <tr>
                        <th className="py-2 text-left text-xs font-semibold text-slate-500">Tramo</th>
                        <th className="py-2 text-right text-xs font-semibold text-slate-500">
                          Cuotas
                        </th>
                        <th className="py-2 text-right text-xs font-semibold text-slate-500">
                          Saldo
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(agingQuery.data ?? []).map((row) => (
                        <tr key={row.bucket}>
                          <td className="py-2.5 font-medium">{row.bucket}</td>
                          <td className="py-2.5 text-right">{formatNumber(row.loanCount)}</td>
                          <td className="py-2.5 text-right font-semibold">
                            {formatCurrency(row.balance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </Card>
        </>
      )}

      {/* Collector Performance (Available to Admin, Analyst, Collector) */}
      <Card>
        <CardHeader
          title="Desempeño de Cobradores"
          description="Gestiones realizadas, promesas de pago y tasa de cumplimiento (GET /api/reports/collector-performance)"
          action={
            collectorQuery.data && collectorQuery.data.length > 0 ? (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Download className="h-3.5 w-3.5" />}
                onClick={() =>
                  exportCsv(
                    'creditflow-collector-performance.csv',
                    ['Cobrador', 'Gestiones', 'Promesas', 'Cumplidas', '% Cumplimiento'],
                    collectorQuery.data.map((c) => [
                      c.collector,
                      c.actions,
                      c.promisesToPay,
                      c.fulfilledPromises,
                      c.fulfillmentPercentage,
                    ]),
                  )
                }
              >
                Exportar CSV
              </Button>
            ) : undefined
          }
        />

        {collectorQuery.isLoading ? (
          <TableSkeleton rows={4} columns={5} />
        ) : collectorQuery.isError ? (
          <ErrorState error={collectorQuery.error} onRetry={() => void collectorQuery.refetch()} />
        ) : (collectorQuery.data?.length ?? 0) === 0 ? (
          <EmptyState
            icon={<BarChart3 className="h-6 w-6" />}
            title="Sin registros de desempeño"
            description="Registra gestiones de cobranza para visualizar métricas por cobrador."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm tabular-nums dark:divide-slate-800">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Cobrador
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Gestiones
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Promesas
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Cumplidas
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    % Cumplimiento
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(collectorQuery.data ?? []).map((row) => (
                  <tr key={row.collector} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-semibold">{row.collector}</td>
                    <td className="px-4 py-3 text-right">{formatNumber(row.actions)}</td>
                    <td className="px-4 py-3 text-right">{formatNumber(row.promisesToPay)}</td>
                    <td className="px-4 py-3 text-right">{formatNumber(row.fulfilledPromises)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatPercent(row.fulfillmentPercentage)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
