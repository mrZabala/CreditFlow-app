import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  CalendarClock,
  CreditCard,
  FileText,
  Lock,
  Paperclip,
  Printer,
  RotateCcw,
  Unlock,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppRoles, SecurityPolicies } from '@/config/permissions';
import { isApiError } from '@/lib/errorNormalizer';
import { PAYMENT_METHOD_LABELS, PAYMENT_METHOD_OPTIONS, PaymentMethod } from '@/types/enums';
import { formatCurrency, formatDate, formatDateTime, toDateInputValue } from '@/utils/formatters';
import { Can } from '@/components/Can';
import { Badge, InstallmentStatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { FormField, Input, Select, Textarea } from '@/components/forms/FormFields';
import { useAuth } from '@/features/auth/AuthContext';
import {
  useAccountPaymentPlan,
  useAccountPayments,
  useCreatePaymentPlan,
  useRegisterAccountPayment,
  useReopenCase,
  useReverseAccountPayment,
  useTransitionCaseStatus,
} from '@/features/portfolios/hooks';
import {
  createPaymentPlanSchema,
  registerAccountPaymentSchema,
  reopenCaseSchema,
  type CreatePaymentPlanFormValues,
  type RegisterAccountPaymentFormValues,
  type ReopenCaseFormValues,
} from '@/features/portfolios/schemas';
import {
  CASE_LIFECYCLE_LABELS,
  CaseLifecycleStatus,
  PAYMENT_PLAN_FREQUENCY_LABELS,
  PAYMENT_PLAN_STATUS_LABELS,
  PaymentPlanFrequency,
  PaymentPlanStatus,
  type PortfolioAccountDto,
  type PortfolioAccountPaymentDto,
} from '@/features/portfolios/types';

export function getLifecycleBadgeTone(
  status?: CaseLifecycleStatus,
): 'neutral' | 'info' | 'success' | 'warning' | 'danger' {
  switch (status) {
    case CaseLifecycleStatus.Completed:
      return 'success';
    case CaseLifecycleStatus.Returned:
    case CaseLifecycleStatus.WrittenOff:
      return 'danger';
    case CaseLifecycleStatus.InProgress:
      return 'warning';
    case CaseLifecycleStatus.Managed:
      return 'info';
    default:
      return 'neutral';
  }
}

export function CaseLifecycleControls({ account }: { account: PortfolioAccountDto }) {
  const { user } = useAuth();
  const transitionMutation = useTransitionCaseStatus();
  const reopenMutation = useReopenCase();
  const [returnReason, setReturnReason] = useState('');
  const [showReturnBox, setShowReturnBox] = useState(false);

  const lifecycle = account.lifecycleStatus ?? CaseLifecycleStatus.New;
  const isReturned = lifecycle === CaseLifecycleStatus.Returned;
  const isCollector = user?.role === AppRoles.Collector;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReopenCaseFormValues>({
    resolver: zodResolver(reopenCaseSchema),
    defaultValues: {
      targetStatus: CaseLifecycleStatus.InProgress,
      reason: '',
    },
  });

  const handleTransition = async (newStatus: CaseLifecycleStatus, reason?: string) => {
    try {
      await transitionMutation.mutateAsync({
        accountId: account.id,
        payload: { newStatus, reason: reason || null },
      });
      toast.success(`Estado actualizado a: ${CASE_LIFECYCLE_LABELS[newStatus]}`);
      setShowReturnBox(false);
      setReturnReason('');
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo cambiar el estado del caso.');
    }
  };

  const onSubmitReopen = async (values: ReopenCaseFormValues) => {
    try {
      await reopenMutation.mutateAsync({
        accountId: account.id,
        payload: values,
      });
      toast.success('Caso reabierto y registrado en la bitácora de auditoría.');
      reset();
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo reabrir el caso.');
    }
  };

  if (isReturned) {
    return (
      <div className="rounded-xl border border-rose-300 bg-rose-50/90 p-3.5 text-xs dark:border-rose-900/60 dark:bg-rose-950/40 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-rose-800 dark:text-rose-200">
            <Lock className="h-4 w-4" />
            Caso Devuelto · Bloqueado (Solo Supervisor)
          </div>
          <Badge tone="danger">{CASE_LIFECYCLE_LABELS[CaseLifecycleStatus.Returned]}</Badge>
        </div>
        {account.returnedReason && (
          <p className="text-rose-700 dark:text-rose-300">
            Motivo de devolución: <strong>{account.returnedReason}</strong>
          </p>
        )}
        {isCollector ? (
          <p className="text-rose-700 dark:text-rose-300">
            No puedes registrar gestiones, abonos ni planes de pago en un caso devuelto. Solicita a
            tu Supervisor o Administrador que lo reabra.
          </p>
        ) : (
          <Can permission={SecurityPolicies.AdminOnly}>
            <form
              onSubmit={handleSubmit(onSubmitReopen)}
              className="grid gap-2 border-t border-rose-200 pt-3 sm:grid-cols-12 dark:border-rose-900/60"
            >
              <div className="sm:col-span-3">
                <Select
                  aria-label="Estado al reabrir"
                  {...register('targetStatus', { valueAsNumber: true })}
                >
                  <option value={CaseLifecycleStatus.InProgress}>Reabrir → Trabajando</option>
                  <option value={CaseLifecycleStatus.New}>Reabrir → Nuevo</option>
                </Select>
              </div>
              <div className="sm:col-span-6">
                <Input
                  placeholder="Motivo obligatorio de reapertura para auditoría..."
                  hasError={Boolean(errors.reason)}
                  {...register('reason')}
                />
                {errors.reason && (
                  <p className="mt-1 text-[11px] text-rose-600">{errors.reason.message}</p>
                )}
              </div>
              <div className="sm:col-span-3 flex items-start justify-end">
                <Button
                  type="submit"
                  size="sm"
                  isLoading={isSubmitting || reopenMutation.isPending}
                  leftIcon={<Unlock className="h-3.5 w-3.5" />}
                >
                  Reabrir Caso
                </Button>
              </div>
            </form>
          </Can>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/60">
      <div className="flex items-center gap-2">
        <span className="font-medium text-slate-500">Ciclo de vida:</span>
        <Badge tone={getLifecycleBadgeTone(lifecycle)}>{CASE_LIFECYCLE_LABELS[lifecycle]}</Badge>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {lifecycle === CaseLifecycleStatus.New && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => void handleTransition(CaseLifecycleStatus.InProgress)}
            isLoading={transitionMutation.isPending}
          >
            Marcar Trabajando
          </Button>
        )}
        <Button
          size="sm"
          variant="outline"
          onClick={() => setShowReturnBox((v) => !v)}
          disabled={transitionMutation.isPending}
        >
          Devolver caso
        </Button>
        <Can permission={SecurityPolicies.AdminOnly}>
          {lifecycle !== CaseLifecycleStatus.WrittenOff && (
            <Button
              size="sm"
              variant="danger"
              onClick={() =>
                void handleTransition(
                  CaseLifecycleStatus.WrittenOff,
                  'Caso castigado por Supervisor/Administrador.',
                )
              }
              isLoading={transitionMutation.isPending}
            >
              Castigar
            </Button>
          )}
        </Can>
      </div>
      {showReturnBox && (
        <div className="flex w-full flex-wrap items-center gap-2 border-t border-slate-200 pt-2 dark:border-slate-800">
          <Input
            placeholder="Motivo obligatorio para devolver el caso..."
            value={returnReason}
            onChange={(e) => setReturnReason(e.target.value)}
            className="flex-1"
          />
          <Button
            size="sm"
            variant="danger"
            disabled={returnReason.trim().length < 4}
            isLoading={transitionMutation.isPending}
            onClick={() => void handleTransition(CaseLifecycleStatus.Returned, returnReason.trim())}
          >
            Confirmar devolución
          </Button>
        </div>
      )}
    </div>
  );
}

function openPrintableReceipt(account: PortfolioAccountDto, payment: PortfolioAccountPaymentDto) {
  const win = window.open('', '_blank', 'width=640,height=720');
  if (!win) {
    toast.error('Permite ventanas emergentes para imprimir el recibo.');
    return;
  }
  const html = `<!doctype html>
  <html lang="es"><head><meta charset="utf-8"><title>Recibo ${payment.receiptNumber}</title>
  <style>
    body{font-family:system-ui,sans-serif;padding:32px;color:#0f172a;max-width:560px;margin:0 auto;}
    h1{color:#092B59;margin:0 0 4px;} .muted{color:#64748b;font-size:12px;}
    table{width:100%;border-collapse:collapse;margin-top:20px;}
    td{padding:8px 0;border-bottom:1px solid #e2e8f0;font-size:14px;}
    td:last-child{text-align:right;font-weight:600;}
    .total{font-size:20px;color:#092B59;font-weight:800;}
    @media print { button { display:none; } }
  </style></head><body>
  <h1>CreditFlow · Comprobante de Pago</h1>
  <p class="muted">Recibo No. ${payment.receiptNumber} · Emitido: ${formatDateTime(payment.paymentDate)}</p>
  <table>
    <tr><td>Titular / Deudor</td><td>${account.debtorName}</td></tr>
    <tr><td>Documento</td><td>${account.documentNumber}</td></tr>
    <tr><td>Entidad / Cuenta</td><td>${account.sourceEntity} · ${account.externalAccountNumber}</td></tr>
    <tr><td>Método de Pago</td><td>${PAYMENT_METHOD_LABELS[payment.paymentMethod]}</td></tr>
    <tr><td>Referencia</td><td>${payment.referenceNumber || 'N/A'}</td></tr>
    <tr><td>Registrado por</td><td>${payment.createdBy}</td></tr>
    <tr><td><strong>Monto Recibido</strong></td><td class="total">${formatCurrency(payment.amount, account.currency)}</td></tr>
  </table>
  <p class="muted" style="margin-top:24px;">Estado: ${payment.isReversed ? 'ANULADO / REVERSADO' : 'APLICADO'}</p>
  <button onclick="window.print()" style="margin-top:16px;padding:10px 16px;background:#092B59;color:#fff;border:none;border-radius:8px;cursor:pointer;">Imprimir / Guardar PDF</button>
  </body></html>`;
  win.document.write(html);
  win.document.close();
}

export function AccountPaymentsTab({
  account,
  isLocked = false,
}: {
  account: PortfolioAccountDto;
  isLocked?: boolean;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [reversingId, setReversingId] = useState<number | null>(null);
  const [reversalReason, setReversalReason] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<{
    fileName: string;
    contentType: string;
    base64: string;
  } | null>(null);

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
    setEvidenceFile(null);
    reset({
      amount: account.nextPlanInstallmentAmount ?? (remainingBalance > 0 ? remainingBalance : 0),
      paymentMethod: PaymentMethod.Transfer,
      paymentDate: toDateInputValue(),
      referenceNumber: '',
      notes: '',
    });
  }, [account.id, account.nextPlanInstallmentAmount, remainingBalance, reset]);

  const handleEvidenceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setEvidenceFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('El comprobante no debe superar 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] ?? '' : result;
      setEvidenceFile({
        fileName: file.name,
        contentType: file.type || 'application/octet-stream',
        base64,
      });
    };
    reader.readAsDataURL(file);
  };

  const onSubmit = async (values: RegisterAccountPaymentFormValues) => {
    if (isLocked) return;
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
          evidenceFileName: evidenceFile?.fileName ?? null,
          evidenceContentType: evidenceFile?.contentType ?? null,
          evidenceDataBase64: evidenceFile?.base64 ?? null,
          notes: values.notes || null,
        },
      });
      toast.success(`Abono registrado · Recibo ${created.receiptNumber}`);
      setEvidenceFile(null);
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

      {!isLocked && (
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

          <FormField id="case-pay-evidence" label="Evidencia (Imagen/PDF ≤ 5MB)">
            <label className="flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-dashed border-slate-300 px-3 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300">
              <Paperclip className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {evidenceFile ? evidenceFile.fileName : 'Adjuntar comprobante...'}
              </span>
              <input
                id="case-pay-evidence"
                type="file"
                accept="image/*,.pdf"
                onChange={handleEvidenceChange}
                className="hidden"
              />
            </label>
          </FormField>

          <FormField id="case-pay-notes" label="Notas" error={errors.notes?.message}>
            <Input id="case-pay-notes" placeholder="Observaciones..." {...register('notes')} />
          </FormField>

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
      )}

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
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={p.isReversed ? 'danger' : 'success'}>
                      {p.isReversed ? 'Reversado' : 'Aplicado'}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => openPrintableReceipt(account, p)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-[#092B59] hover:bg-slate-100 dark:text-sky-300 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Printer className="h-3 w-3" />
                      Recibo
                    </button>
                    {p.evidenceDataBase64 && (
                      <a
                        href={`data:${p.evidenceContentType || 'application/octet-stream'};base64,${p.evidenceDataBase64}`}
                        download={p.evidenceFileName || `comprobante-${p.receiptNumber}`}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300"
                      >
                        <FileText className="h-3 w-3" />
                        Evidencia
                      </a>
                    )}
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

export function AccountPaymentPlanTab({
  account,
  isLocked = false,
  maxCollectorDiscountPct = 15,
}: {
  account: PortfolioAccountDto;
  isLocked?: boolean;
  maxCollectorDiscountPct?: number;
}) {
  const { user } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const planQuery = useAccountPaymentPlan(account.id);
  const createPlanMutation = useCreatePaymentPlan();

  const remainingBalance =
    account.remainingBalance ?? Math.max(0, account.totalDebt - (account.paidAmount ?? 0));
  const referenceDebt = remainingBalance > 0 ? remainingBalance : account.totalDebt;
  const tomorrow = toDateInputValue(new Date(Date.now() + 86_400_000));

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreatePaymentPlanFormValues>({
    resolver: zodResolver(createPaymentPlanSchema),
    defaultValues: {
      agreedTotalAmount: referenceDebt,
      downPaymentAmount: 0,
      installmentsCount: 3,
      frequency: PaymentPlanFrequency.Monthly,
      firstDueDate: tomorrow,
      notes: '',
    },
  });

  const watchedAgreed = Number(watch('agreedTotalAmount') || 0);
  const discountPct =
    referenceDebt > 0 && watchedAgreed > 0 && watchedAgreed < referenceDebt
      ? Math.round(((referenceDebt - watchedAgreed) / referenceDebt) * 1000) / 10
      : 0;
  const requiresSupervisorApproval =
    user?.role === AppRoles.Collector && discountPct > maxCollectorDiscountPct;

  useEffect(() => {
    setServerError(null);
    reset({
      agreedTotalAmount: referenceDebt,
      downPaymentAmount: 0,
      installmentsCount: 3,
      frequency: PaymentPlanFrequency.Monthly,
      firstDueDate: tomorrow,
      notes: '',
    });
  }, [account.id, referenceDebt, reset, tomorrow]);

  const onSubmit = async (values: CreatePaymentPlanFormValues) => {
    if (isLocked) return;
    setServerError(null);
    try {
      const created = await createPlanMutation.mutateAsync({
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
      if (created.status === PaymentPlanStatus.PendingApproval) {
        toast.info(
          `Plan enviado a aprobación de Supervisor (descuento ${created.discountPercentage ?? discountPct}% supera tu límite de ${maxCollectorDiscountPct}%).`,
        );
      } else {
        toast.success('Plan / acuerdo de pago activado correctamente.');
      }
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
              Plan · {activePlan.installmentsCount} cuota(s) (
              {PAYMENT_PLAN_FREQUENCY_LABELS[activePlan.frequency]})
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                tone={
                  activePlan.status === PaymentPlanStatus.PendingApproval
                    ? 'warning'
                    : activePlan.status === PaymentPlanStatus.Broken
                      ? 'danger'
                      : 'info'
                }
              >
                {PAYMENT_PLAN_STATUS_LABELS[activePlan.status]}
              </Badge>
              <Badge tone="neutral">
                Acordado: {formatCurrency(activePlan.agreedTotalAmount, account.currency)}
              </Badge>
              {(activePlan.discountPercentage ?? 0) > 0 && (
                <Badge tone="warning">Desc. {activePlan.discountPercentage}%</Badge>
              )}
            </div>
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

      {requiresSupervisorApproval && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            El descuento solicitado (<strong>{discountPct}%</strong>) supera el límite autorizado
            para gestores (<strong>{maxCollectorDiscountPct}%</strong>). Al guardar, el plan quedará
            en estado <strong>Pendiente de Aprobación</strong> hasta que un Supervisor lo apruebe.
          </p>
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

      {!isLocked && (
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-3 sm:grid-cols-3" noValidate>
          <FormField
            id="plan-total"
            label={`Monto total acordado${discountPct > 0 ? ` (Desc. ${discountPct}%)` : ''}`}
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
              {requiresSupervisorApproval
                ? 'Enviar plan a aprobación'
                : activePlan
                  ? 'Reemplazar plan de pago'
                  : 'Crear plan de pago'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
