import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { isApiError } from '@/lib/errorNormalizer';
import { addMonthsToDateInput, toDateInputValue } from '@/utils/formatters';
import { Button } from '@/components/common/Button';
import { FormField, Input, Select } from '@/components/forms/FormFields';
import { Modal } from '@/components/modals/Modal';
import { useAssignCollectorGoal, useTeamsList } from '@/features/teams/hooks';
import { collectorGoalSchema, type CollectorGoalFormValues } from '@/features/teams/schemas';

export interface CollectorGoalTarget {
  userId: number;
  fullName: string;
  username: string;
  collectionGoalAmount?: number;
  targetClientsCount?: number;
  goalDueDate?: string | null;
  teamId?: number | null;
}

export function CollectorGoalModal({
  open,
  onClose,
  target,
}: {
  open: boolean;
  onClose: () => void;
  target: CollectorGoalTarget | null;
}) {
  const teamsQuery = useTeamsList(open);
  const assignMutation = useAssignCollectorGoal();
  const [serverError, setServerError] = useState<string | null>(null);

  const defaultDueDate = addMonthsToDateInput(toDateInputValue(), 1);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CollectorGoalFormValues>({
    resolver: zodResolver(collectorGoalSchema),
    defaultValues: {
      collectionGoalAmount: 250000,
      targetClientsCount: 50,
      goalDueDate: defaultDueDate,
      teamId: 0,
    },
  });

  useEffect(() => {
    if (!open || !target) return;
    setServerError(null);
    reset({
      collectionGoalAmount: target.collectionGoalAmount || 250000,
      targetClientsCount: target.targetClientsCount || 50,
      goalDueDate: target.goalDueDate ? target.goalDueDate.slice(0, 10) : defaultDueDate,
      teamId: target.teamId ?? 0,
    });
  }, [open, target, reset, defaultDueDate]);

  const onSubmit = async (values: CollectorGoalFormValues) => {
    if (!target) return;
    setServerError(null);
    try {
      await assignMutation.mutateAsync({
        userId: target.userId,
        payload: {
          collectionGoalAmount: values.collectionGoalAmount,
          targetClientsCount: values.targetClientsCount,
          goalDueDate: new Date(`${values.goalDueDate}T23:59:59Z`).toISOString(),
          teamId: values.teamId > 0 ? values.teamId : null,
        },
      });
      toast.success(`Meta actualizada para ${target.fullName}.`);
      onClose();
    } catch (error) {
      setServerError(isApiError(error) ? error.message : 'No se pudo guardar la meta del gestor.');
    }
  };

  const busy = isSubmitting || assignMutation.isPending;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={target ? `Asignar Meta · ${target.fullName}` : 'Asignar Meta de Gestor'}
      description="Define cuánto debe recolectar este gestor, cuántos clientes atenderá, fecha límite y equipo."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" form="collector-goal-form" isLoading={busy}>
            Guardar meta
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
        id="collector-goal-form"
        onSubmit={handleSubmit(onSubmit)}
        className="grid gap-4 sm:grid-cols-2"
        noValidate
      >
        <FormField
          id="goal-amount"
          label="Meta de recolección (RD$)"
          required
          error={errors.collectionGoalAmount?.message}
        >
          <Input
            id="goal-amount"
            type="number"
            step="0.01"
            min="1"
            hasError={Boolean(errors.collectionGoalAmount)}
            {...register('collectionGoalAmount')}
          />
        </FormField>

        <FormField
          id="goal-clients"
          label="Clientes objetivo a atender"
          required
          error={errors.targetClientsCount?.message}
        >
          <Input
            id="goal-clients"
            type="number"
            min="1"
            hasError={Boolean(errors.targetClientsCount)}
            {...register('targetClientsCount')}
          />
        </FormField>

        <FormField
          id="goal-dueDate"
          label="Fecha de vencimiento de meta"
          required
          error={errors.goalDueDate?.message}
        >
          <Input
            id="goal-dueDate"
            type="date"
            hasError={Boolean(errors.goalDueDate)}
            {...register('goalDueDate')}
          />
        </FormField>

        <FormField id="goal-teamId" label="Equipo asignado" error={errors.teamId?.message}>
          <Select
            id="goal-teamId"
            disabled={teamsQuery.isLoading}
            {...register('teamId', { valueAsNumber: true })}
          >
            <option value={0}>Sin equipo asignado</option>
            {(teamsQuery.data ?? [])
              .filter((t) => t.active)
              .map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
          </Select>
        </FormField>
      </form>
    </Modal>
  );
}
