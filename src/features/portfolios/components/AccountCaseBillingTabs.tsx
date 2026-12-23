import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarClock, CreditCard, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { SecurityPolicies } from '@/config/permissions';
import { isApiError } from '@/lib/errorNormalizer';
import { PAYMENT_METHOD_LABELS, PAYMENT_METHOD_OPTIONS, PaymentMethod } from '@/types/enums';
import { formatCurrency, formatDate, formatDateTime, toDateInputValue } from '@/utils/formatters';
import { Can } from '@/components/Can';
import { Badge, InstallmentStatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { FormField, Input, Select, Textarea } from '@/components/forms/FormFields';
import {
  useAccountPaymentPlan,
  useAccountPayments,
  useCreatePaymentPlan,
  useRegisterAccountPayment,
  useReverseAccountPayment,
} from '@/features/portfolios/hooks';
import {
  createPaymentPlanSchema,
  registerAccountPaymentSchema,
  type CreatePaymentPlanFormValues,
  type RegisterAccountPaymentFormValues,
} from '@/features/portfolios/schemas';
import {
  PAYMENT_PLAN_FREQUENCY_LABELS,
  PaymentPlanFrequency,
  type PortfolioAccountDto,
} from '@/features/portfolios/types';

export function AccountPaymentsTab({ account }: { account: PortfolioAccountDto }) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [reversingId, setReversingId] = useState<number | null>(null);
  const [reversalReason, setReversalReason] = useState('');

  const paymentsQuery = useAccountPayments(account.id);
  const registerMutation = useRegisterAccountPayment();
  const reverseMutation = useReverseAccountPayment();

  const remainingBalance =
    account.remainingBalance ?? Math.max(0, account.totalDebt - (account.paidAmount ?? 0));

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RegisterAccountPaymentFormValues>({
    resolver: zodResolver(registerAccountPaymentSchema),
    defaultValues: {
      amount: account.nextPlanInstallmentAmount ?? (remainingBalance > 0 ? remainingBalance : 0),
      paymentMethod: PaymentMethod.Transfer,
      paymentDate: toDateInputValue(),
      referenceNumber: '',
      notes: '',
    },
  });

  useEffect(() => {
    setServerError(null);
    reset({
      amount: account.nextPlanInstallmentAmount ?? (remainingBalance > 0 ? remainingBalance : 0),
      paymentMethod: PaymentMethod.Transfer,
      paymentDate: toDateInputValue(),
      referenceNumber: '',
      notes: '',
    });
  }, [account.id, account.nextPlanInstallmentAmount, remainingBalance, reset]);

  const onSubmit = async (values: RegisterAccountPaymentFormValues) => {
    setServerError(null);
    const idempotencyKey = `case-${account.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    try {
      const created = await registerMutation.mutateAsync({
        accountId: account.id,
        payload: {
          amount: Number(values.amount),
          paymentMethod: values.paymentMethod,
          paymentDate: new Date(`${values.paymentDate}T12:00:00Z`).toISOString(),
          referenceNumber: values.referenceNumber || null,
          idempotencyKey,
          notes: values.notes || null,
        },
      });
      toast.success(`Abono registrado · Recibo ${created.receiptNumber}`);
      reset({
        amount: 0,
        paymentMethod: PaymentMethod.Transfer,
        paymentDate: toDateInputValue(),
        referenceNumber: '',
        notes: '',
      });
    } catch (error) {
      setServerError(isApiError(error) ? error.message : 'No se pudo registrar el abono.');
    }
  };

  const handleReverse = async (paymentId: number) => {
    if (!reversalReason.trim()) {
      toast.error('Ingresa el motivo de reversión.');
      return;
    }
    try {
      await reverseMutation.mutateAsync({ paymentId, reason: reversalReason.trim() });
      toast.success('Abono reversado correctamente.');
      setReversingId(null);
      setReversalReason('');
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo reversar el abono.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 rounded-xl bg-slate-50 p-3.5 text-xs sm:grid-cols-3 dark:bg-slate-950">
        <div>
          <p className="text-slate-500">Deuda Original</p>
          <p className="text-sm font-bold tabular-nums">
            {formatCurrency(account.totalDebt, account.currency)}
          </p>
        </div>
        <div>
          <p className="text-slate-500">Total Abonado</p>
          <p className="text-sm font-bold tabular-nums text-emerald-600">
            {formatCurrency(account.paidAmount ?? 0, account.currency)}
          </p>
        </div>
        <div>
          <p className="text-slate-500">Saldo Pendiente</p>
          <p className="text-sm font-bold tabular-nums text-[#CE1126]">
            {formatCurrency(remainingBalance, account.currency)}
          </p>
        </div>
      </div>

      {serverError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-3 sm:grid-cols-3" noValidate>
        <FormField id="case-pay-amount" label="Monto del abono" required error={errors.amount?.message}>
          <Input
            id="case-pay-amount"
            type="number"
            step="0.01"
            min="0.01"
            hasError={Boolean(errors.amount)}
            {...register('amount', { valueAsNumber: true })}
          />
        </FormField>

        <FormField
          id="case-pay-method"
          label="Método de pago"
          required
          error={errors.paymentMethod?.message}
        >
          <Select
            id="case-pay-method"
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

        <FormField id="case-pay-date" label="Fecha" required error={errors.paymentDate?.message}>
          <Input
            id="case-pay-date"
            type="date"
            hasError={Boolean(errors.paymentDate)}
            {...register('paymentDate')}
          />
        </FormField>

        <FormField
          id="case-pay-ref"
          label="Referencia / Comprobante"
          error={errors.referenceNumber?.message}
        >
          <Input
            id="case-pay-ref"
            placeholder="Ej. TRF-88421"
            {...register('referenceNumber')}
          />
        </FormField>

        <div className="sm:col-span-2">
          <FormField id="case-pay-notes" label="Notas" error={errors.notes?.message}>
            <Input id="case-pay-notes" placeholder="Observaciones del abono..." {...register('notes')} />
          </FormField>
        </div>

        <div className="sm:col-span-3 flex justify-end">
          <Button
            type="submit"
            isLoading={isSubmitting || registerMutation.isPending}
            leftIcon={<CreditCard className="h-4 w-4" />}
          >
            Registrar abono al caso
          </Button>
        </div>
      </form>

      <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Historial de abonos ({paymentsQuery.data?.length ?? 0})
        </p>
        {paymentsQuery.isLoading ? (
          <p className="text-xs text-slate-500">Cargando abonos...</p>
        ) : (paymentsQuery.data?.length ?? 0) === 0 ? (
          <p className="text-xs text-slate-500">Sin abonos registrados en este caso.</p>
        ) : (
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {paymentsQuery.data!.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {p.receiptNumber}
                    </span>{' '}
                    · <span className="font-bold">{formatCurrency(p.amount, account.currency)}</span>{' '}
                    · {PAYMENT_METHOD_LABELS[p.paymentMethod]}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={p.isReversed ? 'danger' : 'success'}>
                      {p.isReversed ? 'Reversado' : 'Aplicado'}
                    </Badge>
                    {!p.isReversed && (
                      <Can permission={SecurityPolicies.AdminOnly}>
                        <button
                          type="button"
                          onClick={() => {
                            setReversingId(reversingId === p.id ? null : p.id);
                            setReversalReason('');
                          }}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Reversar
                        </button>
                      </Can>
                    )}
                  </div>
                </div>
                <p className="mt-1 text-slate-500">
                  {formatDateTime(p.paymentDate)} · Ref: {p.referenceNumber || '—'} · Por {p.createdBy}
                </p>
                {p.isReversed && p.reversalReason && (
                  <p className="mt-1 text-rose-600">Motivo reverso: {p.reversalReason}</p>
                )}
                {reversingId === p.id && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2 dark:border-slate-800">
                    <Input
                      placeholder="Motivo de reversión..."
                      value={reversalReason}
                      onChange={(e) => setReversalReason(e.target.value)}
                      className="flex-1"
                    />
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => void handleReverse(p.id)}
                      isLoading={reverseMutation.isPending}
                    >
                      Confirmar reverso
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AccountPaymentPlanTab({ account }: { account: PortfolioAccountDto }) {
  const [serverError, setServerError] = useState<string | null>(null);
  const planQuery = useAccountPaymentPlan(account.id);
  const createPlanMutation = useCreatePaymentPlan();

  const remainingBalance =
    account.remainingBalance ?? Math.max(0, account.totalDebt - (account.paidAmount ?? 0));
  const tomorrow = toDateInputValue(new Date(Date.now() + 86_400_000));

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreatePaymentPlanFormValues>({
    resolver: zodResolver(createPaymentPlanSchema),
    defaultValues: {
      agreedTotalAmount: remainingBalance > 0 ? remainingBalance : account.totalDebt,
      downPaymentAmount: 0,
      installmentsCount: 3,
      frequency: PaymentPlanFrequency.Monthly,
      firstDueDate: tomorrow,
      notes: '',
    },
  });

  useEffect(() => {
    setServerError(null);
    reset({
      agreedTotalAmount: remainingBalance > 0 ? remainingBalance : account.totalDebt,
      downPaymentAmount: 0,
      installmentsCount: 3,
      frequency: PaymentPlanFrequency.Monthly,
      firstDueDate: tomorrow,
      notes: '',
    });
  }, [account.id, account.totalDebt, remainingBalance, reset, tomorrow]);

  const onSubmit = async (values: CreatePaymentPlanFormValues) => {
    setServerError(null);
    try {
      await createPlanMutation.mutateAsync({
        accountId: account.id,
        payload: {
          agreedTotalAmount: Number(values.agreedTotalAmount),
          downPaymentAmount: Number(values.downPaymentAmount),
          installmentsCount: Number(values.installmentsCount),
          frequency: values.frequency,
          firstDueDate: new Date(`${values.firstDueDate}T00:00:00Z`).toISOString(),
          notes: values.notes || null,
        },
      });
      toast.success('Plan / acuerdo de pago guardado correctamente.');
    } catch (error) {
      setServerError(isApiError(error) ? error.message : 'No se pudo crear el plan de pago.');
    }
  };

  const activePlan = planQuery.data;

  return (
    <div className="space-y-5">
      {activePlan && (
        <div className="rounded-xl border border-[#2583EB]/30 bg-[#EAF3FC]/40 p-3.5 text-xs dark:bg-[#2583EB]/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold text-[#092B59] dark:text-white">
              Plan Activo · {activePlan.installmentsCount} cuota(s) (
              {PAYMENT_PLAN_FREQUENCY_LABELS[activePlan.frequency]})
            </p>
            <Badge tone="info">
              Acordado: {formatCurrency(activePlan.agreedTotalAmount, account.currency)}
            </Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
              <thead>
                <tr>
                  <th className="py-1.5 text-left font-semibold text-slate-500">#</th>
                  <th className="py-1.5 text-left font-semibold text-slate-500">Vencimiento</th>
                  <th className="py-1.5 text-right font-semibold text-slate-500">Cuota</th>
                  <th className="py-1.5 text-right font-semibold text-slate-500">Pagado</th>
                  <th className="py-1.5 text-left font-semibold text-slate-500">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {activePlan.installments.map((inst) => (
                  <tr key={inst.id}>
                    <td className="py-1.5 font-mono font-semibold">{inst.installmentNumber}</td>
                    <td className="py-1.5">{formatDate(inst.dueDate)}</td>
                    <td className="py-1.5 text-right tabular-nums font-semibold">
                      {formatCurrency(inst.scheduledAmount, account.currency)}
                    </td>
                    <td className="py-1.5 text-right tabular-nums text-emerald-600">
                      {formatCurrency(inst.paidAmount, account.currency)}
                    </td>
                    <td className="py-1.5">
                      <InstallmentStatusBadge status={inst.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-3 sm:grid-cols-3" noValidate>
        <FormField
          id="plan-total"
          label="Monto total acordado"
          required
          error={errors.agreedTotalAmount?.message}
        >
          <Input
            id="plan-total"
            type="number"
            step="0.01"
            min="0.01"
            hasError={Boolean(errors.agreedTotalAmount)}
            {...register('agreedTotalAmount', { valueAsNumber: true })}
          />
        </FormField>

        <FormField
          id="plan-down"
          label="Abono inicial (opcional)"
          error={errors.downPaymentAmount?.message}
        >
          <Input
            id="plan-down"
            type="number"
            step="0.01"
            min="0"
            hasError={Boolean(errors.downPaymentAmount)}
            {...register('downPaymentAmount', { valueAsNumber: true })}
          />
        </FormField>

        <FormField
          id="plan-count"
          label="Número de cuotas"
          required
          error={errors.installmentsCount?.message}
        >
          <Input
            id="plan-count"
            type="number"
            min={1}
            max={60}
            hasError={Boolean(errors.installmentsCount)}
            {...register('installmentsCount', { valueAsNumber: true })}
          />
        </FormField>

        <FormField id="plan-freq" label="Frecuencia" required error={errors.frequency?.message}>
          <Select
            id="plan-freq"
            hasError={Boolean(errors.frequency)}
            {...register('frequency', { valueAsNumber: true })}
          >
            <option value={PaymentPlanFrequency.Weekly}>Semanal (cada 7 días)</option>
            <option value={PaymentPlanFrequency.Biweekly}>Quincenal (cada 14 días)</option>
            <option value={PaymentPlanFrequency.Monthly}>Mensual</option>
          </Select>
        </FormField>

        <FormField
          id="plan-first"
          label="Fecha del primer pago"
          required
          error={errors.firstDueDate?.message}
        >
          <Input
            id="plan-first"
            type="date"
            min={toDateInputValue()}
            hasError={Boolean(errors.firstDueDate)}
            {...register('firstDueDate')}
          />
        </FormField>

        <FormField id="plan-notes" label="Condiciones / Notas" error={errors.notes?.message}>
          <Textarea
            id="plan-notes"
            rows={1}
            placeholder="Acuerdo pactado con el titular..."
            {...register('notes')}
          />
        </FormField>

        <div className="sm:col-span-3 flex justify-end">
          <Button
            type="submit"
            isLoading={isSubmitting || createPlanMutation.isPending}
            leftIcon={<CalendarClock className="h-4 w-4" />}
          >
            {activePlan ? 'Reemplazar plan de pago' : 'Crear plan de pago'}
          </Button>
        </div>
      </form>
    </div>
  );
}
