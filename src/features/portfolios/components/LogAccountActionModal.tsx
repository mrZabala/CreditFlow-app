import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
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
import {
  useLogPortfolioAccountAction,
  usePortfolioAccountActions,
} from '@/features/portfolios/hooks';
import {
  logAccountActionSchema,
  type LogAccountActionFormValues,
} from '@/features/portfolios/schemas';
import type { PortfolioAccountDto } from '@/features/portfolios/types';

export function LogAccountActionModal({
  open,
  onClose,
  account,
}: {
  open: boolean;
  onClose: () => void;
  account: PortfolioAccountDto | null;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const actionsQuery = usePortfolioAccountActions(open && account ? account.id : 0);
  const logMutation = useLogPortfolioAccountAction();

  const tomorrow = toDateInputValue(new Date(Date.now() + 86_400_000));

  const {
    register,
    handleSubmit,
    watch,
    reset,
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
      onClose();
    } catch (error) {
      setServerError(isApiError(error) ? error.message : 'No se pudo guardar la gestión.');
    }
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
        <>
          <Button variant="outline" onClick={onClose} disabled={logMutation.isPending}>
            Cerrar
          </Button>
          <Button
            type="submit"
            form="log-account-action-form"
            isLoading={isSubmitting || logMutation.isPending}
          >
            Guardar gestión
          </Button>
        </>
      }
    >
      {account && (
        <div className="space-y-5">
          {/* Debtor contact quick card */}
          <div className="grid gap-3 rounded-xl bg-slate-50 p-3.5 text-xs sm:grid-cols-3 dark:bg-slate-950">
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
        </div>
      )}
    </Modal>
  );
}
