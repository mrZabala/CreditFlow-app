import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { isApiError } from '@/lib/errorNormalizer';
import { addMonthsToDateInput, toDateInputValue } from '@/utils/formatters';
import { Button } from '@/components/common/Button';
import { FormField, Input, Select, Textarea } from '@/components/forms/FormFields';
import { Modal } from '@/components/modals/Modal';
import { PORTFOLIO_CURRENCY_OPTIONS } from '@/features/portfolios/types';
import { useCreateTeam, useUpdateTeam } from '@/features/teams/hooks';
import { teamFormSchema, type TeamFormValues } from '@/features/teams/schemas';
import type { CollectorTeamDto } from '@/features/teams/types';

export function TeamFormModal({
  open,
  onClose,
  team,
}: {
  open: boolean;
  onClose: () => void;
  team?: CollectorTeamDto | null;
}) {
  const isEditing = Boolean(team);
  const createMutation = useCreateTeam();
  const updateMutation = useUpdateTeam();
  const [serverError, setServerError] = useState<string | null>(null);

  const defaultDue = addMonthsToDateInput(toDateInputValue(), 1);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TeamFormValues>({
    resolver: zodResolver(teamFormSchema),
    defaultValues: {
      name: '',
      description: '',
      currency: 'DOP',
      teamGoalAmount: 1000000,
      goalDueDate: defaultDue,
      active: true,
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (team) {
      reset({
        name: team.name,
        description: team.description,
        currency: (team.currency as 'DOP' | 'USD' | 'EUR') || 'DOP',
        teamGoalAmount: team.teamGoalAmount,
        goalDueDate: team.goalDueDate ? team.goalDueDate.slice(0, 10) : defaultDue,
        active: team.active,
      });
    } else {
      reset({
        name: '',
        description: '',
        currency: 'DOP',
        teamGoalAmount: 1000000,
        goalDueDate: defaultDue,
        active: true,
      });
    }
  }, [open, team, reset, defaultDue]);

  const busy = isSubmitting || createMutation.isPending || updateMutation.isPending;

  const onSubmit = async (values: TeamFormValues) => {
    setServerError(null);
    const isoDueDate = new Date(`${values.goalDueDate}T23:59:59Z`).toISOString();
    try {
      if (team) {
        await updateMutation.mutateAsync({
          id: team.id,
          payload: {
            name: values.name,
            description: values.description,
            currency: values.currency,
            teamGoalAmount: values.teamGoalAmount,
            goalDueDate: isoDueDate,
            active: values.active,
          },
        });
        toast.success(`Equipo "${values.name}" actualizado.`);
      } else {
        await createMutation.mutateAsync({
          name: values.name,
          description: values.description,
          currency: values.currency,
          teamGoalAmount: values.teamGoalAmount,
          goalDueDate: isoDueDate,
        });
        toast.success(
          `Equipo "${values.name}" creado. Ahora puedes vincular gestores desde su botón Meta.`,
        );
      }
      onClose();
    } catch (error) {
      setServerError(isApiError(error) ? error.message : 'No se pudo guardar el equipo.');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? `Editar equipo · ${team?.name}` : 'Crear equipo de gestores'}
      description="Configura el equipo y su meta de recolección. Los gestores se vinculan al equipo asignándoles su meta individual."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" form="team-form" isLoading={busy}>
            {isEditing ? 'Guardar cambios' : 'Crear equipo'}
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
        id="team-form"
        onSubmit={handleSubmit(onSubmit)}
        className="grid gap-4 sm:grid-cols-2"
        noValidate
      >
        <FormField
          id="team-name"
          label="Nombre del equipo"
          required
          error={errors.name?.message}
          className="sm:col-span-2"
        >
          <Input
            id="team-name"
            placeholder="Ej. Cobranza Norte"
            hasError={Boolean(errors.name)}
            {...register('name')}
          />
        </FormField>

        <FormField
          id="team-goal"
          label="Meta de recolección"
          required
          error={errors.teamGoalAmount?.message}
        >
          <Input
            id="team-goal"
            type="number"
            step="0.01"
            min="0"
            hasError={Boolean(errors.teamGoalAmount)}
            {...register('teamGoalAmount')}
          />
        </FormField>

        <FormField id="team-currency" label="Moneda" required error={errors.currency?.message}>
          <Select id="team-currency" {...register('currency')}>
            {PORTFOLIO_CURRENCY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField
          id="team-due"
          label="Fecha límite de la meta"
          required
          error={errors.goalDueDate?.message}
          className="sm:col-span-2"
        >
          <Input
            id="team-due"
            type="date"
            hasError={Boolean(errors.goalDueDate)}
            {...register('goalDueDate')}
          />
        </FormField>

        <FormField
          id="team-desc"
          label="Descripción / Especialidad"
          error={errors.description?.message}
          className="sm:col-span-2"
        >
          <Textarea
            id="team-desc"
            placeholder="Ej. Equipo especializado en tarjetas vencidas y cobro compulsivo..."
            hasError={Boolean(errors.description)}
            {...register('description')}
          />
        </FormField>

        {isEditing && (
          <div className="sm:col-span-2">
            <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300 text-[#2583EB]"
                {...register('active')}
              />
              Equipo activo
            </label>
          </div>
        )}
      </form>
    </Modal>
  );
}
