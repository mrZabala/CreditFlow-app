import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { isApiError } from '@/lib/errorNormalizer';
import {
  COLLECTION_CHANNEL_OPTIONS,
  COLLECTION_OUTCOME_OPTIONS,
  CollectionChannel,
  CollectionOutcome,
  LoanStatus,
} from '@/types/enums';
import { formatCurrency, toDateInputValue } from '@/utils/formatters';
import { Button } from '@/components/common/Button';
import { FormField, Input, Select, Textarea } from '@/components/forms/FormFields';
import { Modal } from '@/components/modals/Modal';
import { useLoansList } from '@/features/loans/hooks';
import { useCreateCollectionAction } from '@/features/collections/hooks';
import {
  createCollectionSchema,
  type CreateCollectionFormValues,
} from '@/features/collections/schemas';

export function CreateCollectionModal({
  open,
  onClose,
  defaultLoanId,
}: {
  open: boolean;
  onClose: () => void;
  defaultLoanId?: number;
}) {
  const loansQuery = useLoansList(open && !defaultLoanId);
  const createMutation = useCreateCollectionAction();
  const [serverError, setServerError] = useState<string | null>(null);

  const tomorrow = toDateInputValue(new Date(Date.now() + 86_400_000));

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateCollectionFormValues>({
    resolver: zodResolver(createCollectionSchema),
    defaultValues: {
      loanId: defaultLoanId ?? 0,
      actionDate: toDateInputValue(),
      channel: CollectionChannel.Call,
      outcome: CollectionOutcome.PromiseToPay,
      notes: '',
      promiseDate: tomorrow,
      promisedAmount: '',
    },
  });

  const outcome = watch('outcome');
  const isPromise = Number(outcome) === CollectionOutcome.PromiseToPay;

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({
      loanId: defaultLoanId ?? 0,
      actionDate: toDateInputValue(),
      channel: CollectionChannel.Call,
      outcome: CollectionOutcome.PromiseToPay,
      notes: '',
      promiseDate: tomorrow,
      promisedAmount: '',
    });
  }, [open, defaultLoanId, reset, tomorrow]);

  const busy = isSubmitting || createMutation.isPending;

  const onSubmit = async (values: CreateCollectionFormValues) => {
    setServerError(null);
    try {
      await createMutation.mutateAsync({
        loanId: values.loanId,
        actionDate: new Date(`${values.actionDate}T12:00:00Z`).toISOString(),
        channel: values.channel,
        outcome: values.outcome,
        notes: values.notes,
        promiseDate:
          isPromise && values.promiseDate
            ? new Date(`${values.promiseDate}T23:59:59Z`).toISOString()
            : null,
        promisedAmount:
          isPromise && values.promisedAmount !== '' && values.promisedAmount !== undefined
            ? Number(values.promisedAmount)
            : null,
      });
      toast.success('Gestión de cobranza registrada.');
      onClose();
    } catch (error) {
      setServerError(
        isApiError(error) ? error.message : 'No se pudo registrar la gestión de cobranza.',
      );
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Registrar gestión de cobranza"
      description="Documenta el contacto con el cliente o registra una promesa de pago con fecha futura."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" form="create-collection-form" isLoading={busy}>
            Guardar gestión
          </Button>
        </>
      }
    >
      {serverError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {serverError}
        </div>
      )}

      <form
        id="create-collection-form"
        onSubmit={handleSubmit(onSubmit)}
        className="grid gap-4 sm:grid-cols-2"
        noValidate
      >
        {!defaultLoanId && (
          <FormField
            id="coll-loanId"
            label="Préstamo"
            required
            error={errors.loanId?.message}
            className="sm:col-span-2"
          >
            <Select
              id="coll-loanId"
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
          id="coll-date"
          label="Fecha de gestión"
          required
          error={errors.actionDate?.message}
        >
          <Input
            id="coll-date"
            type="date"
            hasError={Boolean(errors.actionDate)}
            {...register('actionDate')}
          />
        </FormField>

        <FormField id="coll-channel" label="Canal" required error={errors.channel?.message}>
          <Select
            id="coll-channel"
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

        <FormField
          id="coll-outcome"
          label="Resultado"
          required
          error={errors.outcome?.message}
          className="sm:col-span-2"
        >
          <Select
            id="coll-outcome"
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

        {isPromise && (
          <>
            <FormField
              id="coll-promiseDate"
              label="Fecha de promesa"
              required
              error={errors.promiseDate?.message}
              hint="Debe ser una fecha futura (COLL_001)."
            >
              <Input
                id="coll-promiseDate"
                type="date"
                min={tomorrow}
                hasError={Boolean(errors.promiseDate)}
                {...register('promiseDate')}
              />
            </FormField>

            <FormField
              id="coll-promisedAmount"
              label="Monto prometido (RD$)"
              required
              error={errors.promisedAmount?.message}
              hint="Debe ser mayor que cero (COLL_002)."
            >
              <Input
                id="coll-promisedAmount"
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
          id="coll-notes"
          label="Notas de la gestión"
          required
          error={errors.notes?.message}
          className="sm:col-span-2"
        >
          <Textarea
            id="coll-notes"
            placeholder="Resumen de la conversación o acuerdo alcanzado..."
            hasError={Boolean(errors.notes)}
            {...register('notes')}
          />
        </FormField>
      </form>
    </Modal>
  );
}
