import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Copy, MessageCircle, PhoneCall } from 'lucide-react';
import { toast } from 'sonner';
import { AppRoles } from '@/config/permissions';
import { isApiError } from '@/lib/errorNormalizer';
import {
  COLLECTION_CHANNEL_LABELS,
  COLLECTION_CHANNEL_OPTIONS,
  COLLECTION_OUTCOME_OPTIONS,
  CollectionChannel,
  CollectionOutcome,
  PORTFOLIO_ACCOUNT_STATUS_OPTIONS,
  PortfolioAccountStatus,
} from '@/types/enums';
import { formatCurrency, formatDate, formatDateTime, toDateInputValue } from '@/utils/formatters';
import { Badge, CollectionOutcomeBadge, PortfolioAccountStatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { FormField, Input, Select, Textarea } from '@/components/forms/FormFields';
import { Modal } from '@/components/modals/Modal';
import { useAuth } from '@/features/auth/AuthContext';
import {
  AccountPaymentPlanTab,
  AccountPaymentsTab,
  CaseLifecycleControls,
} from '@/features/portfolios/components/AccountCaseBillingTabs';
import {
  useLogPortfolioAccountAction,
  usePortfolioAccountActions,
} from '@/features/portfolios/hooks';
import {
  logAccountActionSchema,
  type LogAccountActionFormValues,
} from '@/features/portfolios/schemas';
import { CaseLifecycleStatus, type PortfolioAccountDto } from '@/features/portfolios/types';

export function LogAccountActionModal({
  open,
  onClose,
  account,
  onSaveAndNext,
  hasNext = false,
  maxCollectorDiscountPct = 15,
}: {
  open: boolean;
  onClose: () => void;
  account: PortfolioAccountDto | null;
  onSaveAndNext?: () => void;
  hasNext?: boolean;
  maxCollectorDiscountPct?: number;
}) {
  const { user } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [modalTab, setModalTab] = useState<'action' | 'payments' | 'plan'>('action');
  const advanceAfterSaveRef = useRef(false);
  const actionsQuery = usePortfolioAccountActions(open && account ? account.id : 0);
  const logMutation = useLogPortfolioAccountAction();

  const isReturnedLocked =
    account?.lifecycleStatus === CaseLifecycleStatus.Returned &&
    user?.role === AppRoles.Collector;

  const tomorrow = toDateInputValue(new Date(Date.now() + 86_400_000));

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LogAccountActionFormValues>({
    resolver: zodResolver(logAccountActionSchema),
    defaultValues: {
      channel: CollectionChannel.Call,
      outcome: CollectionOutcome.PromiseToPay,
      newStatus: PortfolioAccountStatus.PromiseToPay,
      notes: '',
      promiseDate: tomorrow,
      promisedAmount: '',
    },
  });

  const outcome = watch('outcome');
  const isPromise = Number(outcome) === CollectionOutcome.PromiseToPay;

  useEffect(() => {
    if (!open || !account) return;
    setServerError(null);
    setModalTab('action');
    reset({
      channel: CollectionChannel.Call,
      outcome: CollectionOutcome.PromiseToPay,
      newStatus: PortfolioAccountStatus.PromiseToPay,
      notes: '',
      promiseDate: tomorrow,
      promisedAmount: '',
    });
  }, [open, account, reset, tomorrow]);

  const onSubmit = async (values: LogAccountActionFormValues) => {
    if (!account) return;
    setServerError(null);
    try {
      await logMutation.mutateAsync({
        accountId: account.id,
        payload: {
          channel: values.channel,
          outcome: values.outcome,
          newStatus: values.newStatus,
          notes: values.notes,
          promiseDate:
            isPromise && values.promiseDate
              ? new Date(`${values.promiseDate}T23:59:59Z`).toISOString()
              : null,
          promisedAmount:
            isPromise && values.promisedAmount !== '' && values.promisedAmount !== undefined
              ? Number(values.promisedAmount)
              : null,
        },
      });
      toast.success(`Gestión registrada para ${account.debtorName}.`);
      if (advanceAfterSaveRef.current && onSaveAndNext && hasNext) {
        advanceAfterSaveRef.current = false;
        onSaveAndNext();
      } else {
        advanceAfterSaveRef.current = false;
        onClose();
      }
    } catch (error) {
      advanceAfterSaveRef.current = false;
      setServerError(isApiError(error) ? error.message : 'No se pudo guardar la gestión.');
    }
  };

  const cleanPhone = (account?.phone ?? '').replace(/[^\d+]/g, '');
  const whatsappPhone = cleanPhone.replace(/^\+/, '');

  const copyText = async (value: string, label: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copiado: ${value}`);
    } catch {
      toast.error('No se pudo copiar al portapapeles.');
    }
  };

  const applyQuickPreset = (
    presetOutcome: CollectionOutcome,
    presetStatus: PortfolioAccountStatus,
    defaultNote: string,
  ) => {
    setValue('outcome', presetOutcome, { shouldValidate: true });
    setValue('newStatus', presetStatus, { shouldValidate: true });
    setValue('notes', defaultNote, { shouldValidate: true });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={account ? `Gestionar cuenta · ${account.debtorName}` : 'Registrar gestión'}
      description={
        account
          ? `${account.sourceEntity} · Cuenta ${account.externalAccountNumber} · Deuda ${formatCurrency(account.totalDebt)}`
          : undefined
      }
      size="lg"
      footer={
        modalTab === 'action' && !isReturnedLocked ? (
          <>
            <Button variant="outline" onClick={onClose} disabled={logMutation.isPending}>
              Cerrar
            </Button>
            <Button
              type="submit"
              form="log-account-action-form"
              variant={hasNext && onSaveAndNext ? 'outline' : 'primary'}
              onClick={() => {
                advanceAfterSaveRef.current = false;
              }}
              isLoading={isSubmitting || logMutation.isPending}
            >
              Guardar
            </Button>
            {hasNext && onSaveAndNext && (
              <Button
                type="submit"
                form="log-account-action-form"
                onClick={() => {
                  advanceAfterSaveRef.current = true;
                }}
                isLoading={isSubmitting || logMutation.isPending}
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                Guardar y Siguiente
              </Button>
            )}
          </>
        ) : (
          <Button variant="outline" onClick={onClose}>
            Cerrar
          </Button>
        )
      }
    >
      {account && (
        <div className="space-y-5">
          {/* Strict 6-State Lifecycle Controls + Returned Lock / Supervisor Reopen */}
          <CaseLifecycleControls account={account} />

          {/* Case Workspace Tabs: Action / Payments / Payment Plan */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2.5 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setModalTab('action')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                modalTab === 'action'
                  ? 'bg-[#092B59] text-white dark:bg-[#2583EB]'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              Gestión Rápida
            </button>
            <button
              type="button"
              onClick={() => setModalTab('payments')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                modalTab === 'payments'
                  ? 'bg-[#092B59] text-white dark:bg-[#2583EB]'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              Pagos / Abonos
            </button>
            <button
              type="button"
              onClick={() => setModalTab('plan')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                modalTab === 'plan'
                  ? 'bg-[#092B59] text-white dark:bg-[#2583EB]'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              Plan de Pago {account.hasActivePaymentPlan ? '· Activo' : ''}
            </button>
          </div>

          {modalTab === 'payments' ? (
            <AccountPaymentsTab account={account} isLocked={isReturnedLocked} />
          ) : modalTab === 'plan' ? (
            <AccountPaymentPlanTab
              account={account}
              isLocked={isReturnedLocked}
              maxCollectorDiscountPct={maxCollectorDiscountPct}
            />
          ) : (
            <>
          {/* Debtor contact quick card + 1-click Call / WhatsApp / Copy */}
          <div className="rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-slate-950 space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <p className="text-slate-500">Documento / Teléfono</p>
                <p className="font-mono font-semibold text-slate-900 dark:text-white">
                  {account.documentNumber}
                </p>
                <p className="font-medium text-[#002F6C] dark:text-[#38D4E2]">{account.phone}</p>
              </div>
              <div>
                <p className="text-slate-500">Producto / Atraso</p>
                <p className="font-semibold">{account.productName || 'Cuenta de cobro'}</p>
                <p className="text-[#CE1126] font-semibold">{account.daysPastDue} días de atraso</p>
              </div>
              <div>
                <p className="text-slate-500">Deuda Total / Estado</p>
                <p className="text-sm font-bold tabular-nums">
                  {formatCurrency(account.totalDebt, account.currency)}
                </p>
                <div className="mt-0.5">
                  <PortfolioAccountStatusBadge status={account.status} />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/80 pt-2.5 dark:border-slate-800">
              {cleanPhone && (
                <a
                  href={`tel:${cleanPhone}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#092B59] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#124A91]"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  Llamar
                </a>
              )}
              {whatsappPhone && (
                <a
                  href={`https://wa.me/${whatsappPhone}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
              )}
              {account.phone && (
                <button
                  type="button"
                  onClick={() => void copyText(account.phone, 'Teléfono')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copiar tel.
                </button>
              )}
              {account.documentNumber && (
                <button
                  type="button"
                  onClick={() => void copyText(account.documentNumber, 'Documento')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copiar cédula
                </button>
              )}
            </div>

            {/* Quick WhatsApp / SMS Templates with dynamic variables */}
            {whatsappPhone && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200/80 pt-2 dark:border-slate-800">
                <span className="text-[11px] font-semibold text-slate-500">Plantillas WA:</span>
                {[
                  {
                    label: 'Recordatorio cuota',
                    text: `Hola ${account.debtorName}, le recordamos su compromiso pendiente por ${formatCurrency(account.nextPlanInstallmentAmount ?? account.remainingBalance ?? account.totalDebt, account.currency)} con vencimiento ${account.nextPlanDueDate ? formatDate(account.nextPlanDueDate) : 'próximo'}. Por favor confírmenos su pago.`,
                  },
                  {
                    label: 'Confirmación acuerdo',
                    text: `Hola ${account.debtorName}, confirmamos su acuerdo de pago para la cuenta ${account.externalAccountNumber} (${account.sourceEntity}). Saldo pendiente: ${formatCurrency(account.remainingBalance ?? account.totalDebt, account.currency)}.`,
                  },
                  {
                    label: 'Recibo de pago',
                    text: `Hola ${account.debtorName}, confirmamos la recepción de su abono en la cuenta ${account.externalAccountNumber}. Gracias por su pago.`,
                  },
                ].map((tpl) => (
                  <a
                    key={tpl.label}
                    href={`https://wa.me/${whatsappPhone}?text=${encodeURIComponent(tpl.text)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-md bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300"
                  >
                    {tpl.label}
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* 1-click Quick Outcome Presets */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Resultado rápido (1 clic)
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() =>
                  applyQuickPreset(
                    CollectionOutcome.PromiseToPay,
                    PortfolioAccountStatus.PromiseToPay,
                    'Titular contactado, confirma promesa de pago.',
                  )
                }
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer"
              >
                Promesa de pago
              </button>
              <button
                type="button"
                onClick={() =>
                  applyQuickPreset(
                    CollectionOutcome.NoContact,
                    PortfolioAccountStatus.Unreachable,
                    'No contesta la llamada. Se deja registro para reintento.',
                  )
                }
                className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300 cursor-pointer"
              >
                No contesta
              </button>
              <button
                type="button"
                onClick={() =>
                  applyQuickPreset(
                    CollectionOutcome.NoContact,
                    PortfolioAccountStatus.Unreachable,
                    'Número equivocado o fuera de servicio.',
                  )
                }
                className="rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
              >
                Número equivocado
              </button>
              <button
                type="button"
                onClick={() =>
                  applyQuickPreset(
                    CollectionOutcome.RefusalToPay,
                    PortfolioAccountStatus.Contacted,
                    'Titular contactado, manifiesta negativa de pago.',
                  )
                }
                className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 cursor-pointer"
              >
                Se niega a pagar
              </button>
            </div>
          </div>

          {/* Dynamic extra columns from ANY bank/entity */}
          {account.extraData && Object.keys(account.extraData).length > 0 && (
            <div className="rounded-xl border border-slate-200/80 p-3 text-xs dark:border-slate-800">
              <p className="mb-2 font-semibold text-slate-700 dark:text-slate-200">
                Información adicional de {account.sourceEntity}
              </p>
              <div className="grid gap-2 sm:grid-cols-3">
                {Object.entries(account.extraData).map(([key, val]) => (
                  <div key={key} className="rounded-lg bg-slate-50 px-2.5 py-1.5 dark:bg-slate-950">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                      {key}
                    </p>
                    <p className="font-medium text-slate-800 dark:text-slate-200 break-words">
                      {val || '—'}
                    </p>
                  </div>
                ))}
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

          <form
            id="log-account-action-form"
            onSubmit={handleSubmit(onSubmit)}
            className="grid gap-4 sm:grid-cols-3"
            noValidate
          >
            <FormField id="act-channel" label="Canal" required error={errors.channel?.message}>
              <Select
                id="act-channel"
                hasError={Boolean(errors.channel)}
                {...register('channel', { valueAsNumber: true })}
              >
                {COLLECTION_CHANNEL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField id="act-outcome" label="Resultado" required error={errors.outcome?.message}>
              <Select
                id="act-outcome"
                hasError={Boolean(errors.outcome)}
                {...register('outcome', { valueAsNumber: true })}
              >
                {COLLECTION_OUTCOME_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField
              id="act-newStatus"
              label="Nuevo estado"
              required
              error={errors.newStatus?.message}
            >
              <Select
                id="act-newStatus"
                hasError={Boolean(errors.newStatus)}
                {...register('newStatus', { valueAsNumber: true })}
              >
                {PORTFOLIO_ACCOUNT_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </FormField>

            {isPromise && (
              <>
                <FormField
                  id="act-promiseDate"
                  label="Fecha de promesa"
                  required
                  error={errors.promiseDate?.message}
                >
                  <Input
                    id="act-promiseDate"
                    type="date"
                    min={tomorrow}
                    hasError={Boolean(errors.promiseDate)}
                    {...register('promiseDate')}
                  />
                </FormField>
                <FormField
                  id="act-promisedAmount"
                  label="Monto prometido (RD$)"
                  required
                  error={errors.promisedAmount?.message}
                  className="sm:col-span-2"
                >
                  <Input
                    id="act-promisedAmount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    hasError={Boolean(errors.promisedAmount)}
                    {...register('promisedAmount')}
                  />
                </FormField>
              </>
            )}

            <FormField
              id="act-notes"
              label="Detalle de la gestión"
              required
              error={errors.notes?.message}
              className="sm:col-span-3"
            >
              <Textarea
                id="act-notes"
                placeholder="Resumen de la llamada, acuerdo o novedad con el titular..."
                hasError={Boolean(errors.notes)}
                {...register('notes')}
              />
            </FormField>
          </form>

          {/* Historical timeline */}
          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Historial previo ({actionsQuery.data?.length ?? 0})
            </h4>
            {actionsQuery.isLoading ? (
              <p className="text-xs text-slate-400">Cargando historial...</p>
            ) : (actionsQuery.data?.length ?? 0) === 0 ? (
              <p className="text-xs text-slate-400">Esta cuenta aún no tiene gestiones previas.</p>
            ) : (
              <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
                {(actionsQuery.data ?? []).map((act) => (
                  <div
                    key={act.id}
                    className="rounded-lg border border-slate-200/80 p-2.5 text-xs dark:border-slate-800"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Badge tone="neutral">{COLLECTION_CHANNEL_LABELS[act.channel]}</Badge>
                        <CollectionOutcomeBadge outcome={act.outcome} />
                      </div>
                      <span className="text-slate-400">
                        {act.createdBy} · {formatDateTime(act.actionDate)}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-700 dark:text-slate-300">{act.notes}</p>
                    {act.promiseDate && (
                      <p className="mt-1 font-medium text-[#0098A6]">
                        Promesa: {formatCurrency(act.promisedAmount)} el {formatDate(act.promiseDate)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
