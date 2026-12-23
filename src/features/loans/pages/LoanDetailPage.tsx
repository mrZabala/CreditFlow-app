import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CreditCard, PhoneCall, Receipt } from 'lucide-react';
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

export function LoanDetailPage() {
  const { id } = useParams();
  const loanId = Number(id);

  const [activeTab, setActiveTab] = useState<TabId>('installments');
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<PaymentDto | null>(null);

  const loanQuery = useLoanDetail(loanId);
  const paymentsQuery = usePaymentsByLoan(loanId);
  const collectionsQuery = useCollectionsByLoan(loanId);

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
