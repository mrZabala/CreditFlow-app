import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, Eye, Plus, RotateCcw, Search } from 'lucide-react';
import { toast } from 'sonner';
import { SecurityPolicies } from '@/config/permissions';
import { isApiError } from '@/lib/errorNormalizer';
import { PAYMENT_METHOD_LABELS, PAYMENT_METHOD_OPTIONS } from '@/types/enums';
import { formatCurrency, formatDateTime } from '@/utils/formatters';
import { useDebounce } from '@/hooks/useDebounce';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState, ErrorState, PageHeader, TableSkeleton } from '@/components/common/States';
import { Input, Select, Textarea } from '@/components/forms/FormFields';
import { ConfirmDialog } from '@/components/modals/Modal';
import { Pagination } from '@/components/tables/Pagination';
import { Can } from '@/components/Can';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { useLoansList } from '@/features/loans/hooks';
import { CreatePaymentModal } from '@/features/payments/components/CreatePaymentModal';
import { PaymentDetailModal } from '@/features/payments/components/PaymentDetailModal';
import {
  usePaymentsByLoan,
  usePaymentsPaged,
  useReversePayment,
} from '@/features/payments/hooks';
import type { PaymentDto } from '@/features/payments/types';

export function PaymentsPage() {
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [loanFilter, setLoanFilter] = useState<number>(0);
  const [methodFilter, setMethodFilter] = useState<string>('');
  const [createOpen, setCreateOpen] = useState(false);
  const [detailPayment, setDetailPayment] = useState<PaymentDto | null>(null);
  const [reversingPayment, setReversingPayment] = useState<PaymentDto | null>(null);
  const [reversalReason, setReversalReason] = useState('');

  const debouncedSearch = useDebounce(search, 300);

  const loansQuery = useLoansList();
  const pagedQuery = usePaymentsPaged({
    pageNumber,
    pageSize,
    search: debouncedSearch || undefined,
    sortDescending: true,
  });
  const byLoanQuery = usePaymentsByLoan(loanFilter);
  const reverseMutation = useReversePayment();

  const loanMap = useMemo(() => {
    const map = new Map<number, string>();
    (loansQuery.data ?? []).forEach((l) => map.set(l.id, l.loanNumber));
    return map;
  }, [loansQuery.data]);

  const items = useMemo(() => {
    const rawItems = loanFilter > 0 ? (byLoanQuery.data ?? []) : (pagedQuery.data?.items ?? []);
    return rawItems.filter((item) => {
      if (methodFilter && item.paymentMethod !== Number(methodFilter)) return false;
      if (loanFilter > 0 && debouncedSearch) {
        const term = debouncedSearch.toLowerCase();
        return (
          item.receiptNumber.toLowerCase().includes(term) ||
          (item.referenceNumber ?? '').toLowerCase().includes(term)
        );
      }
      return true;
    });
  }, [loanFilter, byLoanQuery.data, pagedQuery.data?.items, methodFilter, debouncedSearch]);

  const isLoading = loanFilter > 0 ? byLoanQuery.isLoading : pagedQuery.isLoading;
  const isError = loanFilter > 0 ? byLoanQuery.isError : pagedQuery.isError;
  const currentError = loanFilter > 0 ? byLoanQuery.error : pagedQuery.error;

  const handleConfirmReverse = async () => {
    if (!reversingPayment) return;
    if (!reversalReason.trim()) {
      toast.error('Debes ingresar el motivo de la reversión.');
      return;
    }
    try {
      await reverseMutation.mutateAsync({
        id: reversingPayment.id,
        reason: reversalReason.trim(),
      });
      toast.success(`Pago ${reversingPayment.receiptNumber} anulado correctamente.`);
      setReversingPayment(null);
      setReversalReason('');
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo revertir el pago.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pagos y Recibos"
        description="Registro idempotente de pagos, comprobantes con distribución en cascada y reversiones administrativas."
        actions={
          <RequirePermission permission={SecurityPolicies.CanRegisterPayments}>
            <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
              Registrar pago
            </Button>
          </RequirePermission>
        }
      />

      <Card>
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              aria-label="Buscar por recibo o referencia"
              placeholder="Buscar por recibo (PAG-...) o referencia..."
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
              aria-label="Filtrar por préstamo"
              value={loanFilter}
              onChange={(e) => setLoanFilter(Number(e.target.value))}
            >
              <option value={0}>Todos los préstamos (paginado)</option>
              {(loansQuery.data ?? []).map((loan) => (
                <option key={loan.id} value={loan.id}>
                  {loan.loanNumber}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-3">
            <Select
              aria-label="Filtrar por método de pago"
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
            >
              <option value="">Todos los métodos</option>
              {PAYMENT_METHOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      {isLoading ? (
        <TableSkeleton rows={6} columns={6} />
      ) : isError ? (
        <ErrorState
          error={currentError}
          onRetry={() => void (loanFilter > 0 ? byLoanQuery.refetch() : pagedQuery.refetch())}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="h-6 w-6" />}
          title="No se encontraron pagos"
          description="Registra un pago o ajusta los filtros actuales."
          action={
            <RequirePermission permission={SecurityPolicies.CanRegisterPayments}>
              <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                Registrar pago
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
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Recibo
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Préstamo
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Fecha
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Método / Ref.
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Monto
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Estado
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((payment) => (
                  <tr key={payment.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white">
                      {payment.receiptNumber}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/loans/${payment.loanId}`}
                        className="font-mono text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                      >
                        {loanMap.get(payment.loanId) ?? `Préstamo #${payment.loanId}`}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {formatDateTime(payment.paymentDate)}
                    </td>
                    <td className="px-4 py-3">
                      <p>{PAYMENT_METHOD_LABELS[payment.paymentMethod]}</p>
                      <p className="text-xs text-slate-500">{payment.referenceNumber || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatCurrency(payment.totalPaid)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={payment.isReversed ? 'danger' : 'success'}>
                        {payment.isReversed ? 'Anulado' : 'Aplicado'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailPayment(payment)}
                          aria-label={`Ver comprobante ${payment.receiptNumber}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {!payment.isReversed && (
                          <Can permission={SecurityPolicies.AdminOnly}>
                            <button
                              type="button"
                              onClick={() => {
                                setReversingPayment(payment);
                                setReversalReason('');
                              }}
                              aria-label={`Revertir pago ${payment.receiptNumber}`}
                              title="Revertir pago"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <RotateCcw className="h-4 w-4" />
                            </button>
                          </Can>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {loanFilter === 0 && pagedQuery.data && (
            <Pagination
              pageNumber={pagedQuery.data.pageNumber}
              pageSize={pagedQuery.data.pageSize}
              totalCount={pagedQuery.data.totalCount}
              totalPages={pagedQuery.data.totalPages}
              onPageChange={setPageNumber}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPageNumber(1);
              }}
            />
          )}
        </Card>
      )}

      <CreatePaymentModal open={createOpen} onClose={() => setCreateOpen(false)} />

      <PaymentDetailModal
        open={Boolean(detailPayment)}
        onClose={() => setDetailPayment(null)}
        payment={detailPayment}
      />

      <ConfirmDialog
        open={Boolean(reversingPayment)}
        onClose={() => setReversingPayment(null)}
        onConfirm={() => void handleConfirmReverse()}
        isLoading={reverseMutation.isPending}
        title="Revertir pago"
        description={`Se anulará el recibo ${reversingPayment?.receiptNumber ?? ''} por ${formatCurrency(reversingPayment?.totalPaid)} y se restaurará el saldo en el préstamo y cuotas.`}
        confirmLabel="Confirmar reversión"
      >
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
          Motivo de la anulación *
        </label>
        <Textarea
          placeholder="Ej. Transferencia duplicada o rechazada por banco"
          value={reversalReason}
          onChange={(e) => setReversalReason(e.target.value)}
        />
      </ConfirmDialog>
    </div>
  );
}
