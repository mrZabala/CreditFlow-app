import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertOctagon, CheckCircle2, DollarSign, Percent, RotateCcw, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/axios';
import { bpoApi } from '@/features/bpo/api';
import { useEscalations, useMyDayQueue, useReportedPayments } from '@/features/bpo/hooks';
import { useAuth } from '@/features/auth/AuthContext';
import { hasPermission, SecurityPolicies } from '@/config/permissions';
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_RECONCILIATION_LABELS,
  PaymentReconciliationStatus,
  PORTFOLIO_ACCOUNT_STATUS_LABELS,
} from '@/types/enums';
import { formatCurrency, formatDate } from '@/utils/formatters';

type Tab = 'queue' | 'payments' | 'escalations' | 'approvals';

interface PendingPlanDto {
  id: number;
  portfolioAccountId: number;
  debtorName: string;
  externalAccountNumber: string;
  currency: string;
  agreedTotalAmount: number;
  discountAmount: number;
  discountPercentage: number;
  installmentsCount: number;
  createdBy: string;
  notes?: string | null;
}

export function CollectionsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canApprove = hasPermission(user, SecurityPolicies.CanApproveOperations);

  const [tab, setTab] = useState<Tab>('queue');
  const [payFilter, setPayFilter] = useState<PaymentReconciliationStatus>(
    PaymentReconciliationStatus.Reported,
  );
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const { data: myDay } = useMyDayQueue(true);
  const { data: payments = [] } = useReportedPayments(payFilter, canApprove);
  const { data: escalations = [] } = useEscalations(canApprove);
  const { data: pendingPlans = [] } = useQuery({
    queryKey: ['bpo', 'pending-approvals'],
    queryFn: () => apiClient.get<PendingPlanDto[]>('/portfolios/pending-approvals').then((r) => r.data),
    enabled: canApprove,
  });

  const approvePlanMutation = useMutation({
    mutationFn: (planId: number) => apiClient.post(`/portfolios/payment-plans/${planId}/approve`),
    onSuccess: () => {
      toast.success('Descuento / Acuerdo aprobado.');
      qc.invalidateQueries({ queryKey: ['bpo', 'pending-approvals'] });
    },
    onError: (err: Error) => toast.error(err.message || 'No se pudo aprobar el plan.'),
  });

  const rejectPlanMutation = useMutation({
    mutationFn: (planId: number) =>
      apiClient.post(`/portfolios/payment-plans/${planId}/reject`, {
        reason: 'Descuento fuera de política rechazado por Supervisor.',
      }),
    onSuccess: () => {
      toast.success('Plan rechazado.');
      qc.invalidateQueries({ queryKey: ['bpo', 'pending-approvals'] });
    },
    onError: (err: Error) => toast.error(err.message || 'No se pudo rechazar el plan.'),
  });

  const reconcileMutation = useMutation({
    mutationFn: (id: number) => bpoApi.reconcilePayment(id),
    onSuccess: () => {
      toast.success('Pago conciliado. Ahora suma a la recuperación real.');
      qc.invalidateQueries({ queryKey: ['bpo', 'reported-payments'] });
      qc.invalidateQueries({ queryKey: ['bpo', 'kpis'] });
    },
    onError: (err: Error) => toast.error(err.message || 'Error al conciliar pago.'),
  });

  const rejectMutation = useMutation({
    mutationFn: () => bpoApi.rejectReportedPayment(rejectingId!, rejectReason),
    onSuccess: () => {
      toast.success('Pago reportado rechazado.');
      qc.invalidateQueries({ queryKey: ['bpo', 'reported-payments'] });
      setRejectingId(null);
      setRejectReason('');
    },
    onError: (err: Error) => toast.error(err.message || 'Error al rechazar pago.'),
  });

  const reopenMutation = useMutation({
    mutationFn: (accountId: number) =>
      bpoApi.reopenAccount(accountId, 'Reabierto por Supervisor desde bandeja de escalaciones.'),
    onSuccess: () => {
      toast.success('Caso reabierto para gestión.');
      qc.invalidateQueries({ queryKey: ['bpo', 'escalations'] });
    },
    onError: (err: Error) => toast.error(err.message || 'No se pudo reabrir el caso.'),
  });

  const queueAccounts = [
    ...(myDay?.promisesDueOrOverdue ?? []),
    ...(myDay?.criticalDelinquencyAccounts ?? []),
  ].filter((acc, idx, arr) => arr.findIndex((x) => x.id === acc.id) === idx);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Gestión de Cobranza
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Cola operativa de cuentas en mora, conciliación de pagos reportados y bandeja de escalaciones.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setTab('queue')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer ${
            tab === 'queue'
              ? 'bg-[#2583EB] text-white'
              : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          Cola de Cobranza ({queueAccounts.length})
        </button>
        {canApprove && (
          <>
            <button
              type="button"
              onClick={() => setTab('payments')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer ${
                tab === 'payments'
                  ? 'bg-[#2583EB] text-white'
                  : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <DollarSign className="h-4 w-4" />
              Pagos Reportados vs. Conciliados ({payments.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('escalations')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer ${
                tab === 'escalations'
                  ? 'bg-rose-600 text-white'
                  : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <AlertOctagon className="h-4 w-4" />
              Excepciones: Negado / Devuelto ({escalations.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('approvals')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer ${
                tab === 'approvals'
                  ? 'bg-amber-600 text-white'
                  : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <Percent className="h-4 w-4" />
              Descuentos por Aprobar ({pendingPlans.length})
            </button>
          </>
        )}
      </div>

      {tab === 'queue' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3 text-left">Deudor / Cuenta</th>
                <th className="px-4 py-3 text-left">Banco</th>
                <th className="px-4 py-3 text-left">Saldo</th>
                <th className="px-4 py-3 text-left">Mora</th>
                <th className="px-4 py-3 text-left">Estado</th>
                <th className="px-4 py-3 text-right">Ficha 360°</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {queueAccounts.map((acc) => (
                <tr key={acc.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{acc.debtorName}</p>
                    <p className="text-xs text-slate-500">{acc.externalAccountNumber}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{acc.sourceEntity}</td>
                  <td className="px-4 py-3 font-semibold">{formatCurrency(acc.remainingBalance, acc.currency)}</td>
                  <td className="px-4 py-3 text-xs font-bold text-rose-400">{acc.daysPastDue} d</td>
                  <td className="px-4 py-3 text-xs">{PORTFOLIO_ACCOUNT_STATUS_LABELS[acc.status]}</td>
                  <td className="px-4 py-3 text-right">
                    {acc.clientId && (
                      <Link
                        to={`/clients/${acc.clientId}`}
                        className="rounded-lg bg-[#2583EB] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Gestionar
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
              {queueAccounts.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Sin cuentas pendientes en la cola prioritaria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'payments' && canApprove && (
        <div className="space-y-4">
          <div className="flex gap-2">
            {[
              PaymentReconciliationStatus.Reported,
              PaymentReconciliationStatus.Reconciled,
              PaymentReconciliationStatus.Rejected,
            ].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setPayFilter(s)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  payFilter === s
                    ? 'bg-[#2583EB] text-white'
                    : 'border border-slate-200 dark:border-slate-700 text-slate-300'
                }`}
              >
                {PAYMENT_RECONCILIATION_LABELS[s]}
              </button>
            ))}
          </div>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3 text-left">Recibo / Fecha</th>
                  <th className="px-4 py-3 text-left">Deudor / Cuenta</th>
                  <th className="px-4 py-3 text-left">Monto / Ref.</th>
                  <th className="px-4 py-3 text-left">Reportado por</th>
                  <th className="px-4 py-3 text-right">Conciliación</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-bold">{p.receiptNumber}</p>
                      <p className="text-xs text-slate-400">{formatDate(p.paymentDate)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{p.debtorName ?? '—'}</p>
                      <p className="text-xs text-slate-400">{p.externalAccountNumber}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-emerald-400">{formatCurrency(p.amount)}</p>
                      <p className="text-xs text-slate-400">
                        {PAYMENT_METHOD_LABELS[p.paymentMethod]} · Ref: {p.referenceNumber ?? 'N/A'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">{p.createdBy}</td>
                    <td className="px-4 py-3 text-right space-x-2">
                      {p.reconciliationStatus === PaymentReconciliationStatus.Reported ? (
                        <>
                          <button
                            type="button"
                            onClick={() => reconcileMutation.mutate(p.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Conciliar
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectingId(p.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-600/20 px-3 py-1.5 text-xs font-semibold text-rose-400 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Rechazar
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">
                          {PAYMENT_RECONCILIATION_LABELS[p.reconciliationStatus]}
                          {p.approvedByName ? ` (${p.approvedByName})` : ''}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {payments.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      No hay pagos en este estado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'escalations' && canApprove && (
        <div className="overflow-x-auto rounded-2xl border border-rose-500/30 bg-white dark:bg-slate-900">
          <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            <thead className="bg-rose-950/30">
              <tr>
                <th className="px-4 py-3 text-left">Deudor / Cuenta</th>
                <th className="px-4 py-3 text-left">Agente</th>
                <th className="px-4 py-3 text-left">Saldo / Mora</th>
                <th className="px-4 py-3 text-left">Motivo Negado a Pago</th>
                <th className="px-4 py-3 text-right">Acción Supervisor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {escalations.map((esc) => (
                <tr key={esc.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{esc.debtorName}</p>
                    <p className="text-xs text-slate-400">{esc.externalAccountNumber}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{esc.assignedCollectorName ?? 'Sin asignar'}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{formatCurrency(esc.remainingBalance, esc.currency)}</p>
                    <p className="text-xs text-rose-400">{esc.daysPastDue} días</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-rose-300 max-w-sm">
                    {esc.refusalReason ?? 'Escalado sin detalle'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => reopenMutation.mutate(esc.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#2583EB] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Reabrir caso
                    </button>
                  </td>
                </tr>
              ))}
              {escalations.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Sin casos escalados en Negado a Pago.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'approvals' && canApprove && (
        <div className="overflow-x-auto rounded-2xl border border-amber-500/30 bg-white dark:bg-slate-900">
          <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            <thead className="bg-amber-950/30">
              <tr>
                <th className="px-4 py-3 text-left">Deudor / Cuenta</th>
                <th className="px-4 py-3 text-left">Agente</th>
                <th className="px-4 py-3 text-right">Total Acordado</th>
                <th className="px-4 py-3 text-right">Descuento / Quita</th>
                <th className="px-4 py-3 text-left">Cuotas / Nota</th>
                <th className="px-4 py-3 text-right">Decisión</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {pendingPlans.map((plan) => (
                <tr key={plan.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900 dark:text-white">{plan.debtorName}</p>
                    <p className="text-xs text-slate-400">{plan.externalAccountNumber}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{plan.createdBy}</td>
                  <td className="px-4 py-3 text-right font-semibold">{formatCurrency(plan.agreedTotalAmount, plan.currency)}</td>
                  <td className="px-4 py-3 text-right font-bold text-amber-400">
                    {plan.discountPercentage}% ({formatCurrency(plan.discountAmount, plan.currency)})
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-300">
                    {plan.installmentsCount} cuotas · {plan.notes ?? 'Sin nota'}
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => approvePlanMutation.mutate(plan.id)}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Aprobar
                    </button>
                    <button
                      type="button"
                      onClick={() => rejectPlanMutation.mutate(plan.id)}
                      className="rounded-lg bg-rose-600/20 px-3 py-1.5 text-xs font-semibold text-rose-400 cursor-pointer"
                    >
                      Rechazar
                    </button>
                  </td>
                </tr>
              ))}
              {pendingPlans.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No hay descuentos o quitas pendientes de aprobación.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {rejectingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Rechazar Pago Reportado</h3>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Indica el motivo del rechazo (ej. comprobante ilegible o no reflejado en banco)..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm text-slate-900 dark:text-white"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectingId(null)} className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-300 cursor-pointer">
                Cancelar
              </button>
              <button type="button" disabled={!rejectReason.trim() || rejectMutation.isPending} onClick={() => rejectMutation.mutate()} className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white cursor-pointer">
                Confirmar Rechazo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
