import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { isApiError } from '@/lib/errorNormalizer';
import { RISK_LEVEL_OPTIONS, RiskLevel } from '@/types/enums';
import { Button } from '@/components/common/Button';
import { FormField, Input, Select } from '@/components/forms/FormFields';
import { Modal } from '@/components/modals/Modal';
import { useCreateClient, useUpdateClient } from '@/features/clients/hooks';
import { clientFormSchema, type ClientFormValues } from '@/features/clients/schemas';
import type { ClientDto } from '@/features/clients/types';

export function ClientFormModal({
  open,
  onClose,
  client,
}: {
  open: boolean;
  onClose: () => void;
  client?: ClientDto | null;
}) {
  const isEditing = Boolean(client);
  const createMutation = useCreateClient();
  const updateMutation = useUpdateClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ClientFormValues>({
    resolver: zodResolver(clientFormSchema),
    defaultValues: {
      documentNumber: '',
      fullName: '',
      email: '',
      phone: '',
      address: '',
      monthlyIncome: 0,
      creditLimit: 0,
      riskLevel: RiskLevel.Low,
      active: true,
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (client) {
      reset({
        documentNumber: client.documentNumber,
        fullName: client.fullName,
        email: client.email,
        phone: client.phone,
        address: client.address,
        monthlyIncome: client.monthlyIncome,
        creditLimit: client.creditLimit,
        riskLevel: client.riskLevel,
        active: client.active,
      });
    } else {
      reset({
        documentNumber: '',
        fullName: '',
        email: '',
        phone: '',
        address: '',
        monthlyIncome: 0,
        creditLimit: 50000,
        riskLevel: RiskLevel.Low,
        active: true,
      });
    }
  }, [open, client, reset]);

  const busy = isSubmitting || createMutation.isPending || updateMutation.isPending;

  const onSubmit = async (values: ClientFormValues) => {
    setServerError(null);
    try {
      if (client) {
        await updateMutation.mutateAsync({
          id: client.id,
          payload: {
            id: client.id,
            documentNumber: values.documentNumber,
            fullName: values.fullName,
            phone: values.phone,
            email: values.email,
            address: values.address,
            monthlyIncome: values.monthlyIncome,
            creditLimit: values.creditLimit,
            riskLevel: values.riskLevel,
            active: values.active,
          },
        });
        toast.success('Cliente actualizado correctamente.');
      } else {
        await createMutation.mutateAsync({
          documentNumber: values.documentNumber,
          fullName: values.fullName,
          phone: values.phone,
          email: values.email,
          address: values.address,
          monthlyIncome: values.monthlyIncome,
          creditLimit: values.creditLimit,
          riskLevel: values.riskLevel,
        });
        toast.success('Cliente creado correctamente.');
      }
      onClose();
    } catch (error) {
      const msg = isApiError(error)
        ? error.message
        : 'No se pudo guardar el cliente. Intenta nuevamente.';
      setServerError(msg);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Editar cliente' : 'Nuevo cliente'}
      description={
        isEditing
          ? 'Actualiza los datos personales, financieros y de riesgo del cliente.'
          : 'Registra un cliente en el CRM de CreditFlow.'
      }
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" form="client-form" isLoading={busy}>
            {isEditing ? 'Guardar cambios' : 'Crear cliente'}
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

      <form id="client-form" onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <FormField
          id="documentNumber"
          label="Número de documento"
          required
          error={errors.documentNumber?.message}
          hint="Cédula o RNC (se normaliza automáticamente en el servidor)."
        >
          <Input
            id="documentNumber"
            placeholder="001-1234567-8"
            hasError={Boolean(errors.documentNumber)}
            {...register('documentNumber')}
          />
        </FormField>

        <FormField id="fullName" label="Nombre completo" required error={errors.fullName?.message}>
          <Input
            id="fullName"
            placeholder="Juan Carlos Pérez"
            hasError={Boolean(errors.fullName)}
            {...register('fullName')}
          />
        </FormField>

        <FormField id="email" label="Correo electrónico" required error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            placeholder="juan@correo.com"
            hasError={Boolean(errors.email)}
            {...register('email')}
          />
        </FormField>

        <FormField id="phone" label="Teléfono" required error={errors.phone?.message}>
          <Input
            id="phone"
            placeholder="809-555-0199"
            hasError={Boolean(errors.phone)}
            {...register('phone')}
          />
        </FormField>

        <FormField
          id="address"
          label="Dirección"
          required
          error={errors.address?.message}
          className="sm:col-span-2"
        >
          <Input
            id="address"
            placeholder="Av. Winston Churchill #45, Santo Domingo"
            hasError={Boolean(errors.address)}
            {...register('address')}
          />
        </FormField>

        <FormField
          id="monthlyIncome"
          label="Ingresos mensuales (RD$)"
          required
          error={errors.monthlyIncome?.message}
        >
          <Input
            id="monthlyIncome"
            type="number"
            step="0.01"
            min="0"
            hasError={Boolean(errors.monthlyIncome)}
            {...register('monthlyIncome')}
          />
        </FormField>

        <FormField
          id="creditLimit"
          label="Límite de crédito (RD$)"
          required
          error={errors.creditLimit?.message}
        >
          <Input
            id="creditLimit"
            type="number"
            step="0.01"
            min="0"
            hasError={Boolean(errors.creditLimit)}
            {...register('creditLimit')}
          />
        </FormField>

        <FormField id="riskLevel" label="Nivel de riesgo" required error={errors.riskLevel?.message}>
          <Select
            id="riskLevel"
            hasError={Boolean(errors.riskLevel)}
            {...register('riskLevel', { valueAsNumber: true })}
          >
            {RISK_LEVEL_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </FormField>

        {isEditing && (
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                {...register('active')}
              />
              Cliente activo
            </label>
          </div>
        )}
      </form>
    </Modal>
  );
}
