import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, ShieldCheck, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { isApiError } from '@/lib/errorNormalizer';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/formatters';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import { Input } from '@/components/forms/FormFields';
import {
  useApprovePaymentPlan,
  usePendingApprovals,
  usePortfolioAuditLogs,
  useRejectPaymentPlan,
  useStaleCases,
} from '@/features/portfolios/hooks';
import { CASE_LIFECYCLE_LABELS } from '@/features/portfolios/types';

export function AdminGovernanceWidgets() {
  const approvalsQuery = usePendingApprovals(true);
  const staleCasesQuery = useStaleCases(true);
  const auditLogsQuery = usePortfolioAuditLogs(20, true);
  const approveMutation = useApprovePaymentPlan();
  const rejectMutation = useRejectPaymentPlan();

  const [rejectingPlanId, setRejectingPlanId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const handleApprove = async (planId: number) => {
    try {
      await approveMutation.mutateAsync(planId);
      toast.success(`Acuerdo #${planId} aprobado y activado.`);
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo aprobar el acuerdo.');
    }
  };

  const handleReject = async (planId: number) => {
    if (!rejectReason.trim()) {
      toast.error('Ingresa el motivo de rechazo.');
      return;
    }
    try {
      await rejectMutation.mutateAsync({ planId, reason: rejectReason.trim() });
      toast.success(`Acuerdo #${planId} rechazado.`);
      setRejectingPlanId(null);
      setRejectReason('');
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo rechazar el acuerdo.');
    }
  };

  const approvals = approvalsQuery.data ?? [];
  const staleCases = staleCasesQuery.data ?? [];
  const auditLogs = auditLogsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pending Discount Approvals */}
        <Card>
          <CardHeader
            title={`Aprobaciones de Descuentos Pendientes (${approvals.length})`}
            description="Acuerdos que superan el tope de descuento permitido al gestor"
          />
          {approvalsQuery.isLoading ? (
            <p className="text-xs text-slate-500">Cargando solicitudes...</p>
          ) : approvals.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">
              Sin acuerdos pendientes de aprobación.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {approvals.map((plan) => (
                <div key={plan.id} className="py-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {plan.debtorName || `Cuenta #${plan.portfolioAccountId}`}{' '}
                        <span className="font-mono text-[11px] font-normal text-slate-400">
                          ({plan.externalAccountNumber})
                        </span>
                      </p>
                      <p className="text-slate-500">
                        Acordado:{' '}
                        <strong>{formatCurrency(plan.agreedTotalAmount, plan.currency)}</strong> ·{' '}
                        {plan.installmentsCount} cuotas · Solicitado por {plan.createdBy}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge tone="warning">Desc. {plan.discountPercentage ?? 0}%</Badge>
                      <Button
                        size="sm"
                        onClick={() => void handleApprove(plan.id)}
                        isLoading={approveMutation.isPending}
                        leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                      >
                        Aprobar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setRejectingPlanId(rejectingPlanId === plan.id ? null : plan.id);
                          setRejectReason('');
                        }}
                        leftIcon={<XCircle className="h-3.5 w-3.5" />}
                      >
                        Rechazar
                      </Button>
                    </div>
                  </div>
                  {rejectingPlanId === plan.id && (
                    <div className="flex items-center gap-2">
                      <Input
                        placeholder="Motivo de rechazo..."
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        className="flex-1"
                      />
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => void handleReject(plan.id)}
                        isLoading={rejectMutation.isPending}
                      >
                        Confirmar
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Stale Cases (Aging without recent contact) */}
        <Card>
          <CardHeader
            title={`Casos Estancados · Sin Contacto Reciente (${staleCases.length})`}
            description="Cuentas activas asignadas sin gestión dentro del umbral configurado"
          />
          {staleCasesQuery.isLoading ? (
            <p className="text-xs text-slate-500">Cargando alertas...</p>
          ) : staleCases.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">
              No hay casos estancados actualmente.
            </p>
          ) : (
            <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-slate-800">
              {staleCases.slice(0, 10).map((item) => (
                <div
                  key={item.portfolioAccountId}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {item.debtorName}{' '}
                      <span className="font-mono text-[11px] font-normal text-slate-400">
                        ({item.externalAccountNumber})
                      </span>
                    </p>
                    <p className="text-slate-500">
                      Gestor: <strong>{item.assignedCollectorName || 'Sin asignar'}</strong> ·{' '}
                      {CASE_LIFECYCLE_LABELS[item.lifecycleStatus]} · Último contacto:{' '}
                      {item.lastActionDate ? formatDate(item.lastActionDate) : 'Nunca'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="danger">
                      <Clock className="h-3 w-3" />
                      {item.daysWithoutContact}d sin gestión
                    </Badge>
                    <span className="font-semibold tabular-nums">
                      {formatCurrency(item.remainingBalance, item.currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Audit Log */}
      <Card>
        <CardHeader
          title="Bitácora de Auditoría Operativa"
          description="Trazabilidad de reasignaciones, devoluciones, reaperturas de Supervisor, aprobaciones y reversos"
        />
        {auditLogsQuery.isLoading ? (
          <p className="text-xs text-slate-500">Cargando bitácora...</p>
        ) : auditLogs.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500">
            Aún no hay eventos registrados en la bitácora.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
              <thead>
                <tr>
                  <th className="py-2 text-left font-semibold text-slate-500">Fecha</th>
                  <th className="py-2 text-left font-semibold text-slate-500">Evento</th>
                  <th className="py-2 text-left font-semibold text-slate-500">Caso</th>
                  <th className="py-2 text-left font-semibold text-slate-500">Cambio</th>
                  <th className="py-2 text-left font-semibold text-slate-500">Motivo</th>
                  <th className="py-2 text-left font-semibold text-slate-500">Usuario</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 whitespace-nowrap text-slate-500">
                      {formatDateTime(log.performedAt)}
                    </td>
                    <td className="py-2">
                      <Badge
                        tone={
                          log.actionType.includes('Reopened') || log.actionType.includes('Approved')
                            ? 'success'
                            : log.actionType.includes('Returned') ||
                                log.actionType.includes('Broken') ||
                                log.actionType.includes('Reversed') ||
                                log.actionType.includes('Rejected')
                              ? 'danger'
                              : 'info'
                        }
                      >
                        {log.actionType === 'CaseReopened' ? (
                          <ShieldCheck className="h-3 w-3" />
                        ) : log.actionType.includes('Broken') ? (
                          <AlertTriangle className="h-3 w-3" />
                        ) : null}
                        {log.actionType}
                      </Badge>
                    </td>
                    <td className="py-2 font-medium">
                      {log.debtorName || (log.portfolioAccountId ? `#${log.portfolioAccountId}` : '—')}
                    </td>
                    <td className="py-2 font-mono text-[11px] text-slate-500">
                      {log.previousValue ? `${log.previousValue} → ` : ''}
                      {log.newValue || '—'}
                    </td>
                    <td className="py-2 text-slate-700 dark:text-slate-300">{log.reason}</td>
                    <td className="py-2 font-semibold">{log.performedBy}</td>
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
