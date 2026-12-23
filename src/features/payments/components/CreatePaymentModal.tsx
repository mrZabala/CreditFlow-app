import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { isApiError } from '@/lib/errorNormalizer';
import { LoanStatus, PAYMENT_METHOD_OPTIONS, PaymentMethod } from '@/types/enums';
import {
  formatCurrency,
  generateIdempotencyKey,
  toDateInputValue,
} from '@/utils/formatters';
import { Button } from '@/components/common/Button';
import { FormField, Input, Select, Textarea } from '@/components/forms/FormFields';
import { Modal } from '@/components/modals/Modal';
import { useLoansList } from '@/features/loans/hooks';
import { useCreatePayment } from '@/features/payments/hooks';
import { createPaymentSchema, type CreatePaymentFormValues } from '@/features/payments/schemas';
import type { PaymentDto } from '@/features/payments/types';

export function CreatePaymentModal({
  open,
  onClose,
  defaultLoanId,
  maxBalance,
}: {
  open: boolean;
  onClose: () => void;
  defaultLoanId?: number;
  maxBalance?: number;
}) {
  const loansQuery = useLoansList(open && !defaultLoanId);
  const createMutation = useCreatePayment();
  const [idempotencyKey, setIdempotencyKey] = useState<string>('');
  const [serverError, setServerError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<PaymentDto | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreatePaymentFormValues>({
    resolver: zodResolver(createPaymentSchema),
    defaultValues: {
      loanId: defaultLoanId ?? 0,
      amount: 0,
      paymentDate: toDateInputValue(),
      paymentMethod: PaymentMethod.Transfer,
      referenceNumber: '',
      notes: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    setIdempotencyKey(generateIdempotencyKey());
    setServerError(null);
    setReceipt(null);
    reset({
      loanId: defaultLoanId ?? 0,
      amount: 0,
      paymentDate: toDateInputValue(),
      paymentMethod: PaymentMethod.Transfer,
      referenceNumber: '',
      notes: '',
    });
  }, [open, defaultLoanId, reset]);

  const busy = isSubmitting || createMutation.isPending;

  const onSubmit = async (values: CreatePaymentFormValues) => {
    setServerError(null);
    try {
      const created = await createMutation.mutateAsync({
        loanId: values.loanId,
        amount: values.amount,
        totalPaid: values.amount,
        paymentDate: values.paymentDate,
        paymentMethod: values.paymentMethod,
        referenceNumber: values.referenceNumber,
        notes: values.notes,
        idempotencyKey,
      });
      setReceipt(created);
      toast.success(`Pago ${created.receiptNumber} aplicado correctamente.`);
    } catch (error) {
      setServerError(isApiError(error) ? error.message : 'No se pudo registrar el pago.');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={receipt ? 'Comprobante de pago aplicado' : 'Registrar pago'}
      description={
        receipt
          ? 'El pago fue distribuido automáticamente en cascada (Mora → Interés → Capital).'
          : 'Incluye protección contra duplicados mediante clave de idempotencia.'
      }
      footer={
        receipt ? (
          <Button onClick={onClose}>Cerrar</Button>
        ) : (
          <>
            <Button variant="outline" onClick={onClose} disabled={busy}>
              Cancelar
            </Button>
            <Button type="submit" form="create-payment-form" isLoading={busy}>
              Aplicar pago
            </Button>
          </>
        )
      }
    >
      {receipt ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
            <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
            <div>
              <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                Recibo {receipt.receiptNumber}
              </p>
              <p className="text-sm text-emerald-700 dark:text-emerald-300">
                Monto aplicado: <strong>{formatCurrency(receipt.totalPaid)}</strong>
              </p>
            </div>
          </div>

          {receipt.allocations.length > 0 && (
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
                  {receipt.allocations.map((alloc) => (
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
      ) : (
        <>
          {serverError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {serverError}
            </div>
          )}

          <form
            id="create-payment-form"
            onSubmit={handleSubmit(onSubmit)}
            className="grid gap-4 sm:grid-cols-2"
            noValidate
          >
            {!defaultLoanId && (
              <FormField
                id="pay-loanId"
                label="Préstamo"
                required
                error={errors.loanId?.message}
                className="sm:col-span-2"
              >
                <Select
                  id="pay-loanId"
                  hasError={Boolean(errors.loanId)}
                  disabled={loansQuery.isLoading}
                  {...register('loanId', { valueAsNumber: true })}
                >
                  <option value={0}>Selecciona un préstamo con saldo pendiente</option>
                  {(loansQuery.data ?? [])
                    .filter((l) => l.remainingBalance > 0 && l.status !== LoanStatus.Paid)
                    .map((loan) => (
                      <option key={loan.id} value={loan.id}>
                        {loan.loanNumber} — Saldo: {formatCurrency(loan.remainingBalance)}
                      </option>
                    ))}
                </Select>
              </FormField>
            )}

            <FormField
              id="pay-amount"
              label="Monto a pagar (RD$)"
              required
              error={errors.amount?.message}
              hint={
                maxBalance !== undefined
                  ? `Saldo capital actual: ${formatCurrency(maxBalance)}`
                  : undefined
              }
            >
              <Input
                id="pay-amount"
                type="number"
                step="0.01"
                min="0.01"
                hasError={Boolean(errors.amount)}
                {...register('amount')}
              />
            </FormField>

            <FormField
              id="pay-date"
              label="Fecha de pago"
              required
              error={errors.paymentDate?.message}
            >
              <Input
                id="pay-date"
                type="date"
                hasError={Boolean(errors.paymentDate)}
                {...register('paymentDate')}
              />
            </FormField>

            <FormField
              id="pay-method"
              label="Método de pago"
              required
              error={errors.paymentMethod?.message}
            >
              <Select
                id="pay-method"
                hasError={Boolean(errors.paymentMethod)}
                {...register('paymentMethod', { valueAsNumber: true })}
              >
                {PAYMENT_METHOD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField
              id="pay-ref"
              label="Número de referencia"
              error={errors.referenceNumber?.message}
            >
              <Input
                id="pay-ref"
                placeholder="TRF-998120"
                hasError={Boolean(errors.referenceNumber)}
                {...register('referenceNumber')}
              />
            </FormField>

            <FormField
              id="pay-notes"
              label="Observaciones"
              error={errors.notes?.message}
              className="sm:col-span-2"
            >
              <Textarea
                id="pay-notes"
                placeholder="Notas adicionales del comprobante..."
                hasError={Boolean(errors.notes)}
                {...register('notes')}
              />
            </FormField>

            <p className="sm:col-span-2 text-[11px] font-mono text-slate-400 truncate">
              Idempotency-Key: {idempotencyKey}
            </p>
          </form>
        </>
      )}
    </Modal>
  );
}
