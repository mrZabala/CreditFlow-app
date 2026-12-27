import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  CreditCard,
  FileText,
  PhoneCall,
  Receipt,
  Send,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/axios';
import { SecurityPolicies } from '@/config/permissions';
import {
  COLLECTION_CHANNEL_LABELS,
  LoanStatus,
  PAYMENT_METHOD_LABELS,
} from '@/types/enums';
import { formatCurrency, formatDate, formatDateTime, formatPercent } from '@/utils/formatters';
import {
  Badge,
  CollectionOutcomeBadge,
  InstallmentStatusBadge,
  LoanStatusBadge,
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
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { useLoanDetail } from '@/features/loans/hooks';
import { usePaymentsByLoan } from '@/features/payments/hooks';
import { CreatePaymentModal } from '@/features/payments/components/CreatePaymentModal';
import { PaymentDetailModal } from '@/features/payments/components/PaymentDetailModal';
import type { PaymentDto } from '@/features/payments/types';
import { useCollectionsByLoan } from '@/features/collections/hooks';
import { CreateCollectionModal } from '@/features/collections/components/CreateCollectionModal';

type TabId = 'installments' | 'payments' | 'collections';

interface PayoffQuoteDto {
  loanId: number;
  loanNumber: string;
  quoteDate: string;
  validUntil: string;
  validityHours: number;
  pendingPrincipal: number;
  pendingInterest: number;
  pendingLateFee: number;
  grossPayoffAmount: number;
  discountPercentage: number;
  discountAmount: number;
  netPayoffAmount: number;
}

export function LoanDetailPage() {
  const { id } = useParams();
  const loanId = Number(id);
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState<TabId>('installments');
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<PaymentDto | null>(null);
  const [payoffQuote, setPayoffQuote] = useState<PayoffQuoteDto | null>(null);
  const [discountPct, setDiscountPct] = useState('0');
  const [loadingQuote, setLoadingQuote] = useState(false);

  const loanQuery = useLoanDetail(loanId);
  const paymentsQuery = usePaymentsByLoan(loanId);
  const collectionsQuery = useCollectionsByLoan(loanId);

  const lifecycleMutation = useMutation({
    mutationFn: async ({ action, reason }: { action: 'approve' | 'reject' | 'disburse' | 'write-off'; reason?: string }) => {
      const res = await apiClient.post(`/loans/${loanId}/${action}`, reason ? { reason } : {});
      return res.data;
    },
    onSuccess: (_, vars) => {
      const labels: Record<string, string> = {
        approve: 'Préstamo aprobado.',
        reject: 'Préstamo rechazado.',
        disburse: 'Préstamo desembolsado.',
        'write-off': 'Préstamo enviado a castigo de cartera.',
      };
      toast.success(labels[vars.action] ?? 'Estado actualizado.');
      qc.invalidateQueries({ queryKey: ['loans'] });
      void loanQuery.refetch();
    },
    onError: (err: any) => toast.error(err?.message || 'No se pudo actualizar el estado del préstamo.'),
  });

  const handleFetchPayoffQuote = async () => {
    setLoadingQuote(true);
    try {
      const res = await apiClient.get<PayoffQuoteDto>(`/loans/${loanId}/payoff-quote`, {
        params: { discountPercentage: Number(discountPct) || 0 },
      });
      setPayoffQuote(res.data);
      toast.success('Cotización de liquidación calculada.');
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo calcular la liquidación.');
    } finally {
      setLoadingQuote(false);
    }
  };

  const handleOpenDocument = async (type: 'amortization' | 'statement' | 'payoff-letter') => {
    try {
      const res = await apiClient.get<string>(`/loans/${loanId}/document/${type}`, {
        responseType: 'text',
      });
      const blob = new Blob([res.data], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo generar el documento.');
    }
  };

  if (loanQuery.isLoading) {
    return (
      <div className="space-y-6">
        <CardSkeleton count={4} />
        <TableSkeleton rows={6} columns={6} />
      </div>
    );
  }

  if (loanQuery.isError || !loanQuery.data) {
    return (
      <ErrorState
        error={loanQuery.error}
        title="No se pudo cargar el préstamo"
        onRetry={() => void loanQuery.refetch()}
      />
    );
  }

  const loan = loanQuery.data;
  const totalInterest = loan.installments.reduce((sum, i) => sum + i.interestAmount, 0);
  const totalLateFee = loan.installments.reduce((sum, i) => sum + i.lateFeeAmount, 0);
  const canOperate = loan.remainingBalance > 0 && loan.status !== LoanStatus.Paid;

  return (
    <div className="space-y-6">
      <div>
        <Link to="/loans">
          <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />}>
            Volver a préstamos
          </Button>
        </Link>
      </div>

      <PageHeader
        title={`Préstamo ${loan.loanNumber}`}
        description={`${loan.clientName ?? `Cliente #${loan.clientId}`} · ${loan.loanProductName ?? `Producto #${loan.loanProductId}`}`}
        actions={
          <>
            <LoanStatusBadge status={loan.status} />
            {canOperate && (
              <>
                <RequirePermission permission={SecurityPolicies.CanRegisterPayments}>
                  <Button
                    onClick={() => setPaymentModalOpen(true)}
                    leftIcon={<CreditCard className="h-4 w-4" />}
                  >
                    Registrar pago
                  </Button>
                </RequirePermission>
                <RequirePermission permission={SecurityPolicies.CanManageCollections}>
                  <Button
                    variant="outline"
                    onClick={() => setCollectionModalOpen(true)}
                    leftIcon={<PhoneCall className="h-4 w-4" />}
                  >
                    Registrar gestión
                  </Button>
                </RequirePermission>
              </>
            )}
          </>
        }
      />

      {/* Financial KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <p className="text-xs text-slate-500">Capital desembolsado</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(loan.principalAmount)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">Intereses del plan</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(totalInterest)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">Mora acumulada</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
            {formatCurrency(totalLateFee)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">Total del préstamo</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(loan.totalAmount)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">Saldo restante</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatCurrency(loan.remainingBalance)}
          </p>
        </Card>
      </div>

      {/* Metadata strip */}
      <Card>
        <div className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <p className="text-xs text-slate-500">Cliente</p>
            <Link
              to={`/clients/${loan.clientId}`}
              className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
            >
              {loan.clientName ?? `Cliente #${loan.clientId}`}
            </Link>
          </div>
          <div>
            <p className="text-xs text-slate-500">Tasa de interés / Mora</p>
            <p className="font-medium tabular-nums">
              {formatPercent(loan.interestRate)} / {formatPercent(loan.lateFeeRate)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Plazo</p>
            <p className="font-medium">{loan.termMonths} meses</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Fecha desembolso</p>
            <p className="font-medium">{formatDate(loan.disbursementDate)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Primer vencimiento</p>
            <p className="font-medium">{formatDate(loan.firstPaymentDate)}</p>
          </div>
        </div>
      </Card>

      {/* Lifecycle, Payoff Quote & Printable Documents */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400 mr-1">
              Ciclo de vida:
            </span>
            <RequirePermission permission={SecurityPolicies.CanApproveOperations}>
              {loan.status === LoanStatus.Requested && (
                <>
                  <Button
                    size="sm"
                    onClick={() => lifecycleMutation.mutate({ action: 'approve' })}
                    isLoading={lifecycleMutation.isPending}
                    leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                  >
                    Aprobar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const reason = window.prompt('Motivo del rechazo (opcional):') ?? undefined;
                      lifecycleMutation.mutate({ action: 'reject', reason });
                    }}
                    leftIcon={<XCircle className="h-3.5 w-3.5" />}
                  >
                    Rechazar
                  </Button>
                </>
              )}
              {loan.status === LoanStatus.Approved && (
                <Button
                  size="sm"
                  onClick={() => lifecycleMutation.mutate({ action: 'disburse' })}
                  isLoading={lifecycleMutation.isPending}
                  leftIcon={<Send className="h-3.5 w-3.5" />}
                >
                  Desembolsar
                </Button>
              )}
              {(loan.status === LoanStatus.Current || loan.status === LoanStatus.Overdue) && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (window.confirm('¿Confirmas enviar este préstamo a Castigo de Cartera (Write-Off)?')) {
                      const reason = window.prompt('Motivo del castigo (opcional):') ?? undefined;
                      lifecycleMutation.mutate({ action: 'write-off', reason });
                    }
                  }}
                  leftIcon={<ShieldAlert className="h-3.5 w-3.5" />}
                >
                  Castigar Cartera
                </Button>
              )}
            </RequirePermission>
            <div className="flex items-center gap-1.5 ml-2">
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={discountPct}
                onChange={(e) => setDiscountPct(e.target.value)}
                title="% Descuento autorizado"
                placeholder="% Desc."
                className="w-20 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => void handleFetchPayoffQuote()}
                isLoading={loadingQuote}
                leftIcon={<Calculator className="h-3.5 w-3.5" />}
              >
                Cotizar Liquidación
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Documentos PDF:
            </span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void handleOpenDocument('amortization')}
              leftIcon={<FileText className="h-3.5 w-3.5" />}
            >
              Amortización
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void handleOpenDocument('statement')}
              leftIcon={<FileText className="h-3.5 w-3.5" />}
            >
              Estado de Cuenta
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void handleOpenDocument('payoff-letter')}
              leftIcon={<FileText className="h-3.5 w-3.5" />}
            >
              Carta de Saldo
            </Button>
          </div>
        </div>

        {payoffQuote && (
          <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-50/70 p-4 text-xs dark:bg-emerald-950/30">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <p className="font-bold text-emerald-800 dark:text-emerald-300">
                Cotización de Liquidación Anticipada — Válida hasta {formatDateTime(payoffQuote.validUntil)} ({payoffQuote.validityHours}h)
              </p>
              <button
                type="button"
                onClick={() => setPayoffQuote(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div>
                <p className="text-slate-500">Capital Pendiente</p>
                <p className="font-semibold tabular-nums">{formatCurrency(payoffQuote.pendingPrincipal)}</p>
              </div>
              <div>
                <p className="text-slate-500">Interés Devengado</p>
                <p className="font-semibold tabular-nums">{formatCurrency(payoffQuote.pendingInterest)}</p>
              </div>
              <div>
                <p className="text-slate-500">Mora Pendiente</p>
                <p className="font-semibold tabular-nums text-rose-600">{formatCurrency(payoffQuote.pendingLateFee)}</p>
              </div>
              <div>
                <p className="text-slate-500">Descuento ({payoffQuote.discountPercentage}%)</p>
                <p className="font-semibold tabular-nums text-sky-600">-{formatCurrency(payoffQuote.discountAmount)}</p>
              </div>
              <div>
                <p className="text-slate-500">Total Neto a Saldar Hoy</p>
                <p className="text-base font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(payoffQuote.netPayoffAmount)}
                </p>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
        {(
          [
            { id: 'installments', label: `Cronograma y Cuotas (${loan.installments.length})` },
            { id: 'payments', label: `Pagos (${paymentsQuery.data?.length ?? 0})` },
            { id: 'collections', label: `Cobranzas (${collectionsQuery.data?.length ?? 0})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab panels */}
      {activeTab === 'installments' && (
        <Card padding={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Cuota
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
                    Total Cuota
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Pagado / Saldo
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Estado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums dark:divide-slate-800">
                {loan.installments.map((inst) => {
                  const balance = Math.max(0, inst.totalDue - inst.amountPaid);
                  return (
                    <tr key={inst.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-mono font-semibold">#{inst.installmentNumber}</td>
                      <td className="px-4 py-3">{formatDate(inst.dueDate)}</td>
                      <td className="px-4 py-3 text-right">{formatCurrency(inst.principalAmount)}</td>
                      <td className="px-4 py-3 text-right">{formatCurrency(inst.interestAmount)}</td>
                      <td className="px-4 py-3 text-right text-rose-600 dark:text-rose-400">
                        {formatCurrency(inst.lateFeeAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {formatCurrency(inst.totalDue)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <p className="text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(inst.amountPaid)}
                        </p>
                        <p className="text-xs text-slate-500">Saldo: {formatCurrency(balance)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <InstallmentStatusBadge status={inst.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {activeTab === 'payments' && (
        <Card padding={false} className="overflow-hidden">
          {paymentsQuery.isLoading ? (
            <div className="p-5">
              <TableSkeleton rows={4} columns={6} />
            </div>
          ) : paymentsQuery.isError ? (
            <div className="p-5">
              <ErrorState error={paymentsQuery.error} onRetry={() => void paymentsQuery.refetch()} />
            </div>
          ) : (paymentsQuery.data?.length ?? 0) === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Receipt className="h-6 w-6" />}
                title="Sin pagos aplicados"
                description="Aún no se registran pagos para este préstamo."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
                <thead className="bg-slate-50/80 dark:bg-slate-950/60">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                      Recibo
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                      Fecha
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                      Método / Referencia
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                      Monto
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                      Estado
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                      Comprobante
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(paymentsQuery.data ?? []).map((payment) => (
                    <tr key={payment.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-mono font-semibold">{payment.receiptNumber}</td>
                      <td className="px-4 py-3">{formatDateTime(payment.paymentDate)}</td>
                      <td className="px-4 py-3">
                        <p>{PAYMENT_METHOD_LABELS[payment.paymentMethod]}</p>
                        <p className="text-xs text-slate-500">{payment.referenceNumber || 'Sin ref.'}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {formatCurrency(payment.totalPaid)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={payment.isReversed ? 'danger' : 'success'}>
                          {payment.isReversed ? 'Anulado' : 'Aplicado'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedPayment(payment)}
                        >
                          Ver distribución
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {activeTab === 'collections' && (
        <Card>
          <CardHeader
            title="Historial de cobranzas"
            description="Gestiones y promesas de pago registradas para este préstamo"
          />
          {collectionsQuery.isLoading ? (
            <TableSkeleton rows={3} columns={5} />
          ) : collectionsQuery.isError ? (
            <ErrorState
              error={collectionsQuery.error}
              onRetry={() => void collectionsQuery.refetch()}
            />
          ) : (collectionsQuery.data?.length ?? 0) === 0 ? (
            <EmptyState
              icon={<PhoneCall className="h-6 w-6" />}
              title="Sin gestiones de cobranza"
              description="No hay gestiones registradas para este préstamo."
            />
          ) : (
            <div className="space-y-3">
              {(collectionsQuery.data ?? []).map((action) => (
                <div
                  key={action.id}
                  className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CollectionOutcomeBadge outcome={action.outcome} />
                      <Badge tone="neutral">{COLLECTION_CHANNEL_LABELS[action.channel]}</Badge>
                    </div>
                    <span className="text-xs text-slate-500">
                      {formatDateTime(action.actionDate)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">{action.notes}</p>
                  {action.promiseDate && (
                    <p className="mt-2 text-xs font-medium text-sky-700 dark:text-sky-400">
                      Promesa de pago: {formatCurrency(action.promisedAmount)} para el{' '}
                      {formatDate(action.promiseDate)}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <CreatePaymentModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        defaultLoanId={loan.id}
        maxBalance={loan.remainingBalance}
      />

      <CreateCollectionModal
        open={collectionModalOpen}
        onClose={() => setCollectionModalOpen(false)}
        defaultLoanId={loan.id}
      />

      <PaymentDetailModal
        open={Boolean(selectedPayment)}
        onClose={() => setSelectedPayment(null)}
        payment={selectedPayment}
      />
    </div>
  );
}
