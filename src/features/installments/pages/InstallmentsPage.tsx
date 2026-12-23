import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Info } from 'lucide-react';
import { INSTALLMENT_STATUS_OPTIONS, InstallmentStatus } from '@/types/enums';
import { formatCurrency, formatDate } from '@/utils/formatters';
import { InstallmentStatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState, ErrorState, PageHeader, TableSkeleton } from '@/components/common/States';
import { Input, Select } from '@/components/forms/FormFields';
import { Modal } from '@/components/modals/Modal';
import { useClientsList } from '@/features/clients/hooks';
import { useLoanDetail, useLoansByClient, useLoansList } from '@/features/loans/hooks';
import type { InstallmentDto } from '@/features/loans/types';

interface EnrichedInstallment extends InstallmentDto {
  loanId: number;
  loanNumber: string;
}

export function InstallmentsPage() {
  const [mode, setMode] = useState<'loan' | 'client'>('loan');
  const [selectedLoanId, setSelectedLoanId] = useState<number>(0);
  const [selectedClientId, setSelectedClientId] = useState<number>(0);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [dueFrom, setDueFrom] = useState('');
  const [dueTo, setDueTo] = useState('');
  const [selectedInstallment, setSelectedInstallment] = useState<EnrichedInstallment | null>(null);

  const loansListQuery = useLoansList();
  const clientsListQuery = useClientsList();

  // Auto-select first overdue (or active) loan so the page immediately surfaces actionable installments
  useEffect(() => {
    if (mode !== 'loan' || selectedLoanId !== 0) return;
    const loans = loansListQuery.data ?? [];
    if (loans.length === 0) return;
    const priorityLoan = loans.find((l) => l.status === 4) ?? loans.find((l) => l.remainingBalance > 0) ?? loans[0];
    if (priorityLoan) setSelectedLoanId(priorityLoan.id);
  }, [mode, selectedLoanId, loansListQuery.data]);

  const loanDetailQuery = useLoanDetail(mode === 'loan' ? selectedLoanId : 0);
  const clientLoansQuery = useLoansByClient(mode === 'client' ? selectedClientId : 0);

  const rawInstallments: EnrichedInstallment[] = useMemo(() => {
    if (mode === 'loan' && loanDetailQuery.data) {
      return loanDetailQuery.data.installments.map((inst) => ({
        ...inst,
        loanId: loanDetailQuery.data.id,
        loanNumber: loanDetailQuery.data.loanNumber,
      }));
    }
    if (mode === 'client' && clientLoansQuery.data) {
      return clientLoansQuery.data.flatMap((loan) =>
        loan.installments.map((inst) => ({
          ...inst,
          loanId: loan.id,
          loanNumber: loan.loanNumber,
        })),
      );
    }
    return [];
  }, [mode, loanDetailQuery.data, clientLoansQuery.data]);

  const filtered = useMemo(() => {
    return rawInstallments.filter((inst) => {
      if (statusFilter && inst.status !== (Number(statusFilter) as InstallmentStatus)) return false;
      const due = inst.dueDate.slice(0, 10);
      if (dueFrom && due < dueFrom) return false;
      if (dueTo && due > dueTo) return false;
      return true;
    });
  }, [rawInstallments, statusFilter, dueFrom, dueTo]);

  const isLoading =
    (mode === 'loan' && selectedLoanId > 0 && loanDetailQuery.isLoading) ||
    (mode === 'client' && selectedClientId > 0 && clientLoansQuery.isLoading);
  const isError =
    (mode === 'loan' && loanDetailQuery.isError) ||
    (mode === 'client' && clientLoansQuery.isError);
  const currentError = mode === 'loan' ? loanDetailQuery.error : clientLoansQuery.error;

  const hasSelection = (mode === 'loan' && selectedLoanId > 0) || (mode === 'client' && selectedClientId > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cuotas por Vencer y En Mora"
        description="Vista enfocada en cuotas accionables para seguimiento de cobro y control de vencimientos."
      />

      <div className="flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 text-xs text-sky-800 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          El backend actual expone cuotas a través de{' '}
          <code className="font-mono">GET /api/loans/{'{id}'}</code> y{' '}
          <code className="font-mono">GET /api/loans/client/{'{clientId}'}</code> (no existe un
          controlador global <code className="font-mono">/api/installments</code>). Selecciona un
          préstamo o un cliente para consultar sus cuotas reales.
        </p>
      </div>

      <Card>
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-2">
            <Select
              aria-label="Modo de consulta"
              value={mode}
              onChange={(e) => setMode(e.target.value as 'loan' | 'client')}
            >
              <option value="loan">Por préstamo</option>
              <option value="client">Por cliente</option>
            </Select>
          </div>

          <div className="md:col-span-4">
            {mode === 'loan' ? (
              <Select
                aria-label="Seleccionar préstamo"
                value={selectedLoanId}
                onChange={(e) => setSelectedLoanId(Number(e.target.value))}
              >
                <option value={0}>Selecciona un préstamo...</option>
                {(loansListQuery.data ?? []).map((loan) => (
                  <option key={loan.id} value={loan.id}>
                    {loan.loanNumber} — Saldo {formatCurrency(loan.remainingBalance)}
                  </option>
                ))}
              </Select>
            ) : (
              <Select
                aria-label="Seleccionar cliente"
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(Number(e.target.value))}
              >
                <option value={0}>Selecciona un cliente...</option>
                {(clientsListQuery.data ?? []).map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.fullName} ({client.documentNumber})
                  </option>
                ))}
              </Select>
            )}
          </div>

          <div className="md:col-span-2">
            <Select
              aria-label="Filtrar por estado de cuota"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">Todos los estados</option>
              {INSTALLMENT_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-2">
            <Input
              type="date"
              aria-label="Vencimiento desde"
              value={dueFrom}
              onChange={(e) => setDueFrom(e.target.value)}
            />
          </div>

          <div className="md:col-span-2">
            <Input
              type="date"
              aria-label="Vencimiento hasta"
              value={dueTo}
              onChange={(e) => setDueTo(e.target.value)}
            />
          </div>
        </div>
      </Card>

      {!hasSelection ? (
        <EmptyState
          icon={<CalendarClock className="h-6 w-6" />}
          title="Selecciona un préstamo o cliente"
          description="Elige un préstamo o cliente en la barra superior para cargar su calendario de cuotas."
        />
      ) : isLoading ? (
        <TableSkeleton rows={6} columns={8} />
      ) : isError ? (
        <ErrorState
          error={currentError}
          onRetry={() =>
            void (mode === 'loan' ? loanDetailQuery.refetch() : clientLoansQuery.refetch())
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="h-6 w-6" />}
          title="No hay cuotas para los filtros actuales"
          description="Prueba limpiando el filtro de estado o fechas."
        />
      ) : (
        <Card padding={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Préstamo / #
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Vencimiento
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Capital
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Interés
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Mora
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Pagado
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Saldo
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Estado
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Detalle
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums dark:divide-slate-800">
                {filtered.map((inst) => {
                  const balance = Math.max(0, inst.totalDue - inst.amountPaid);
                  return (
                    <tr
                      key={`${inst.loanId}-${inst.id}`}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3">
                        <Link
                          to={`/loans/${inst.loanId}`}
                          className="font-mono font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                        >
                          {inst.loanNumber}
                        </Link>
                        <span className="ml-2 text-xs text-slate-500">
                          Cuota #{inst.installmentNumber}
                        </span>
                      </td>
                      <td className="px-4 py-3">{formatDate(inst.dueDate)}</td>
                      <td className="px-4 py-3 text-right">{formatCurrency(inst.principalAmount)}</td>
                      <td className="px-4 py-3 text-right">{formatCurrency(inst.interestAmount)}</td>
                      <td className="px-4 py-3 text-right text-rose-600 dark:text-rose-400">
                        {formatCurrency(inst.lateFeeAmount)}
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(inst.amountPaid)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {formatCurrency(balance)}
                      </td>
                      <td className="px-4 py-3">
                        <InstallmentStatusBadge status={inst.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedInstallment(inst)}
                        >
                          Ver
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={Boolean(selectedInstallment)}
        onClose={() => setSelectedInstallment(null)}
        title={
          selectedInstallment
            ? `Cuota #${selectedInstallment.installmentNumber} · ${selectedInstallment.loanNumber}`
            : ''
        }
        size="sm"
      >
        {selectedInstallment && (
          <dl className="divide-y divide-slate-100 text-sm tabular-nums dark:divide-slate-800">
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Estado</dt>
              <dd>
                <InstallmentStatusBadge status={selectedInstallment.status} />
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Fecha de vencimiento</dt>
              <dd className="font-medium">{formatDate(selectedInstallment.dueDate)}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Capital</dt>
              <dd>{formatCurrency(selectedInstallment.principalAmount)}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Interés</dt>
              <dd>{formatCurrency(selectedInstallment.interestAmount)}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Mora</dt>
              <dd className="text-rose-600">{formatCurrency(selectedInstallment.lateFeeAmount)}</dd>
            </div>
            <div className="flex justify-between py-2.5 font-semibold">
              <dt>Total cuota</dt>
              <dd>{formatCurrency(selectedInstallment.totalDue)}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Monto pagado</dt>
              <dd className="text-emerald-600">{formatCurrency(selectedInstallment.amountPaid)}</dd>
            </div>
            <div className="flex justify-between py-2.5 font-semibold">
              <dt>Saldo pendiente</dt>
              <dd>
                {formatCurrency(
                  Math.max(0, selectedInstallment.totalDue - selectedInstallment.amountPaid),
                )}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Fecha de pago</dt>
              <dd>{formatDate(selectedInstallment.paidDate)}</dd>
            </div>
          </dl>
        )}
      </Modal>
    </div>
  );
}
