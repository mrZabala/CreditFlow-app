import { PAYMENT_METHOD_LABELS } from '@/types/enums';
import { formatCurrency, formatDateTime } from '@/utils/formatters';
import { Badge } from '@/components/common/Badge';
import { Modal } from '@/components/modals/Modal';
import { usePaymentDetail } from '@/features/payments/hooks';
import type { PaymentDto } from '@/features/payments/types';

export function PaymentDetailModal({
  open,
  onClose,
  payment,
}: {
  open: boolean;
  onClose: () => void;
  payment: PaymentDto | null;
}) {
  // Fetch full details including allocations when list item didn't include them
  const detailQuery = usePaymentDetail(open && payment ? payment.id : 0);
  const data = detailQuery.data ?? payment;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={data ? `Recibo ${data.receiptNumber}` : 'Detalle de pago'}
      description="Distribución aplicada a cuotas (Mora, Interés y Capital)"
      size="md"
    >
      {data && (
        <div className="space-y-5">
          <div className="grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2 dark:bg-slate-950">
            <div>
              <p className="text-xs text-slate-500">Monto pagado</p>
              <p className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatCurrency(data.totalPaid)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Estado</p>
              <div className="mt-1">
                <Badge tone={data.isReversed ? 'danger' : 'success'}>
                  {data.isReversed ? 'Anulado / Revertido' : 'Aplicado'}
                </Badge>
              </div>
            </div>
            <div>
              <p className="text-xs text-slate-500">Fecha de pago</p>
              <p className="font-medium">{formatDateTime(data.paymentDate)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Método / Referencia</p>
              <p className="font-medium">
                {PAYMENT_METHOD_LABELS[data.paymentMethod]} · {data.referenceNumber || 'N/A'}
              </p>
            </div>
            {data.idempotencyKey && (
              <div className="sm:col-span-2">
                <p className="text-xs text-slate-500">Idempotency Key</p>
                <p className="font-mono text-xs text-slate-600 dark:text-slate-400">
                  {data.idempotencyKey}
                </p>
              </div>
            )}
            {data.isReversed && (
              <div className="sm:col-span-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                <p className="font-semibold">
                  Revertido el {formatDateTime(data.reversedDate)}
                </p>
                <p className="mt-0.5">Motivo: {data.reversalReason || 'Sin motivo registrado'}</p>
              </div>
            )}
          </div>

          <div>
            <h4 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">
              Distribución por cuota ({data.allocations?.length ?? 0})
            </h4>
            {detailQuery.isLoading && (!data.allocations || data.allocations.length === 0) ? (
              <p className="text-xs text-slate-500">Cargando distribución...</p>
            ) : !data.allocations || data.allocations.length === 0 ? (
              <p className="text-xs text-slate-500">Sin asignaciones detalladas.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="min-w-full divide-y divide-slate-200 text-xs tabular-nums dark:divide-slate-800">
                  <thead className="bg-slate-50 dark:bg-slate-950">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold text-slate-500">Cuota</th>
                      <th className="px-3 py-2 text-right font-semibold text-slate-500">Mora</th>
                      <th className="px-3 py-2 text-right font-semibold text-slate-500">Interés</th>
                      <th className="px-3 py-2 text-right font-semibold text-slate-500">Capital</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.allocations.map((alloc) => (
                      <tr key={alloc.id}>
                        <td className="px-3 py-2 font-mono">
                          #{alloc.installment?.installmentNumber ?? alloc.installmentId}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {formatCurrency(alloc.appliedToLateFee)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {formatCurrency(alloc.appliedToInterest)}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold">
                          {formatCurrency(alloc.appliedToPrincipal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
