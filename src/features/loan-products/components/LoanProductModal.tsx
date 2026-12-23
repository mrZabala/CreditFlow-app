import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { isApiError } from '@/lib/errorNormalizer';
import { Button } from '@/components/common/Button';
import { FormField, Input } from '@/components/forms/FormFields';
import { Modal } from '@/components/modals/Modal';
import { useCreateLoanProduct, useUpdateLoanProduct } from '@/features/loan-products/hooks';
import { loanProductSchema, type LoanProductFormValues } from '@/features/loan-products/schemas';
import type { LoanProductDto } from '@/features/loan-products/types';

export function LoanProductModal({
  open,
  onClose,
  product,
}: {
  open: boolean;
  onClose: () => void;
  product?: LoanProductDto | null;
}) {
  const isEditing = Boolean(product);
  const createMutation = useCreateLoanProduct();
  const updateMutation = useUpdateLoanProduct();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LoanProductFormValues>({
    resolver: zodResolver(loanProductSchema),
    defaultValues: {
      name: '',
      defaultInterestRate: 18,
      lateFeeRate: 2,
      minTermMonths: 6,
      maxTermMonths: 36,
      active: true,
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (product) {
      reset({
        name: product.name,
        defaultInterestRate: product.defaultInterestRate,
        lateFeeRate: product.lateFeeRate,
        minTermMonths: product.minTermMonths,
        maxTermMonths: product.maxTermMonths,
        active: product.active,
      });
    } else {
      reset({
        name: '',
        defaultInterestRate: 18,
        lateFeeRate: 2,
        minTermMonths: 6,
        maxTermMonths: 36,
        active: true,
      });
    }
  }, [open, product, reset]);

  const busy = isSubmitting || createMutation.isPending || updateMutation.isPending;

  const onSubmit = async (values: LoanProductFormValues) => {
    setServerError(null);
    try {
      if (product) {
        await updateMutation.mutateAsync({ id: product.id, payload: values });
        toast.success('Producto crediticio actualizado.');
      } else {
        await createMutation.mutateAsync({
          name: values.name,
          defaultInterestRate: values.defaultInterestRate,
          lateFeeRate: values.lateFeeRate,
          minTermMonths: values.minTermMonths,
          maxTermMonths: values.maxTermMonths,
        });
        toast.success('Producto crediticio creado.');
      }
      onClose();
    } catch (error) {
      setServerError(
        isApiError(error) ? error.message : 'No se pudo guardar el producto crediticio.',
      );
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Editar producto crediticio' : 'Nuevo producto crediticio'}
      description="Configura tasas de interés, mora y rangos de plazo en meses."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" form="loan-product-form" isLoading={busy}>
            {isEditing ? 'Guardar cambios' : 'Crear producto'}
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
        id="loan-product-form"
        onSubmit={handleSubmit(onSubmit)}
        className="grid gap-4 sm:grid-cols-2"
        noValidate
      >
        <FormField
          id="prod-name"
          label="Nombre del producto"
          required
          error={errors.name?.message}
          className="sm:col-span-2"
        >
          <Input
            id="prod-name"
            placeholder="Préstamo Personal Preferencial"
            hasError={Boolean(errors.name)}
            {...register('name')}
          />
        </FormField>

        <FormField
          id="defaultInterestRate"
          label="Tasa de interés anual (%)"
          required
          error={errors.defaultInterestRate?.message}
        >
          <Input
            id="defaultInterestRate"
            type="number"
            step="0.01"
            min="0"
            max="100"
            hasError={Boolean(errors.defaultInterestRate)}
            {...register('defaultInterestRate')}
          />
        </FormField>

        <FormField
          id="lateFeeRate"
          label="Cargo por mora (%)"
          required
          error={errors.lateFeeRate?.message}
        >
          <Input
            id="lateFeeRate"
            type="number"
            step="0.01"
            min="0"
            max="100"
            hasError={Boolean(errors.lateFeeRate)}
            {...register('lateFeeRate')}
          />
        </FormField>

        <FormField
          id="minTermMonths"
          label="Plazo mínimo (meses)"
          required
          error={errors.minTermMonths?.message}
        >
          <Input
            id="minTermMonths"
            type="number"
            min="1"
            max="360"
            hasError={Boolean(errors.minTermMonths)}
            {...register('minTermMonths')}
          />
        </FormField>

        <FormField
          id="maxTermMonths"
          label="Plazo máximo (meses)"
          required
          error={errors.maxTermMonths?.message}
        >
          <Input
            id="maxTermMonths"
            type="number"
            min="1"
            max="360"
            hasError={Boolean(errors.maxTermMonths)}
            {...register('maxTermMonths')}
          />
        </FormField>

        {isEditing && (
          <div className="sm:col-span-2 pt-1">
            <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                {...register('active')}
              />
              Producto activo (disponible para originar préstamos)
            </label>
          </div>
        )}
      </form>
    </Modal>
  );
}
