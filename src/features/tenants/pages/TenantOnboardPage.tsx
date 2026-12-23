import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Building2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { isApiError } from '@/lib/errorNormalizer';
import { Button } from '@/components/common/Button';
import { CreditFlowLogo } from '@/components/common/CreditFlowLogo';
import { FormField, Input, Select } from '@/components/forms/FormFields';
import { tenantsApi } from '@/features/tenants/api';
import { onboardTenantSchema, type OnboardTenantFormValues } from '@/features/tenants/schemas';

export function TenantOnboardPage() {
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<OnboardTenantFormValues>({
    resolver: zodResolver(onboardTenantSchema),
    defaultValues: {
      companyName: '',
      taxId: '',
      companyEmail: '',
      phone: '',
      address: '',
      subscriptionPlan: 'Professional',
      maxUsers: 15,
      adminFullName: '',
      adminUsername: '',
      adminEmail: '',
      adminPassword: '',
    },
  });

  const onSubmit = async (values: OnboardTenantFormValues) => {
    setServerError(null);
    try {
      await tenantsApi.onboard(values);
      toast.success(
        `Empresa "${values.companyName}" registrada. Inicia sesión con @${values.adminUsername}.`,
      );
      navigate('/login', { replace: true });
    } catch (error) {
      setServerError(
        isApiError(error) ? error.message : 'No se pudo completar el registro de la empresa.',
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] px-4 py-10 sm:px-6 dark:bg-[#0B1120]">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-center justify-between">
          <CreditFlowLogo variant="full" />
          <Link to="/login">
            <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />}>
              Volver al login
            </Button>
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200/70 bg-white p-6 sm:p-8 cf-card-shadow dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-1">
            <h1 className="text-2xl font-extrabold text-[#092B59] dark:text-white">
              Alta de Nueva Empresa / Financiera
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Crea un espacio aislado (multi-tenant) con su cuenta inicial de Administrador (
              <code>TenantAdmin</code>).
            </p>
          </div>

          {serverError && (
            <div
              role="alert"
              className="mt-5 rounded-[10px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-[#CE1126] dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-6" noValidate>
            {/* Company Info */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2 text-sm font-bold text-[#092B59] dark:border-slate-800 dark:text-white">
                <Building2 className="h-4 w-4 text-[#2583EB]" />
                Datos de la Entidad
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="onb-companyName"
                  label="Nombre de la empresa"
                  required
                  error={errors.companyName?.message}
                >
                  <Input
                    id="onb-companyName"
                    placeholder="Financiera Caribe SRL"
                    hasError={Boolean(errors.companyName)}
                    {...register('companyName')}
                  />
                </FormField>

                <FormField id="onb-taxId" label="RNC / Tax ID" required error={errors.taxId?.message}>
                  <Input
                    id="onb-taxId"
                    placeholder="RNC123456789"
                    hasError={Boolean(errors.taxId)}
                    {...register('taxId')}
                  />
                </FormField>

                <FormField
                  id="onb-companyEmail"
                  label="Correo corporativo"
                  required
                  error={errors.companyEmail?.message}
                >
                  <Input
                    id="onb-companyEmail"
                    type="email"
                    placeholder="contacto@empresa.com"
                    hasError={Boolean(errors.companyEmail)}
                    {...register('companyEmail')}
                  />
                </FormField>

                <FormField id="onb-phone" label="Teléfono" required error={errors.phone?.message}>
                  <Input
                    id="onb-phone"
                    placeholder="809-555-0000"
                    hasError={Boolean(errors.phone)}
                    {...register('phone')}
                  />
                </FormField>

                <FormField
                  id="onb-address"
                  label="Dirección"
                  required
                  error={errors.address?.message}
                  className="sm:col-span-2"
                >
                  <Input
                    id="onb-address"
                    placeholder="Santo Domingo, República Dominicana"
                    hasError={Boolean(errors.address)}
                    {...register('address')}
                  />
                </FormField>

                <FormField
                  id="onb-plan"
                  label="Plan"
                  required
                  error={errors.subscriptionPlan?.message}
                >
                  <Select id="onb-plan" {...register('subscriptionPlan')}>
                    <option value="Basic">Basic</option>
                    <option value="Professional">Professional</option>
                    <option value="Enterprise">Enterprise</option>
                  </Select>
                </FormField>

                <FormField
                  id="onb-maxUsers"
                  label="Límite de usuarios"
                  required
                  error={errors.maxUsers?.message}
                >
                  <Input
                    id="onb-maxUsers"
                    type="number"
                    min="1"
                    max="1000"
                    hasError={Boolean(errors.maxUsers)}
                    {...register('maxUsers')}
                  />
                </FormField>
              </div>
            </div>

            {/* Initial TenantAdmin */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2 text-sm font-bold text-[#092B59] dark:border-slate-800 dark:text-white">
                <ShieldCheck className="h-4 w-4 text-[#2583EB]" />
                Administrador Inicial (TenantAdmin)
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="onb-adminFullName"
                  label="Nombre completo"
                  required
                  error={errors.adminFullName?.message}
                >
                  <Input
                    id="onb-adminFullName"
                    placeholder="Admin Principal"
                    hasError={Boolean(errors.adminFullName)}
                    {...register('adminFullName')}
                  />
                </FormField>

                <FormField
                  id="onb-adminUsername"
                  label="Usuario"
                  required
                  error={errors.adminUsername?.message}
                >
                  <Input
                    id="onb-adminUsername"
                    placeholder="admin.empresa"
                    hasError={Boolean(errors.adminUsername)}
                    {...register('adminUsername')}
                  />
                </FormField>

                <FormField
                  id="onb-adminEmail"
                  label="Correo electrónico"
                  required
                  error={errors.adminEmail?.message}
                >
                  <Input
                    id="onb-adminEmail"
                    type="email"
                    placeholder="admin@empresa.com"
                    hasError={Boolean(errors.adminEmail)}
                    {...register('adminEmail')}
                  />
                </FormField>

                <FormField
                  id="onb-adminPassword"
                  label="Contraseña"
                  required
                  error={errors.adminPassword?.message}
                >
                  <Input
                    id="onb-adminPassword"
                    type="password"
                    placeholder="Mínimo 8 caracteres"
                    hasError={Boolean(errors.adminPassword)}
                    {...register('adminPassword')}
                  />
                </FormField>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Link to="/login">
                <Button variant="outline">Cancelar</Button>
              </Link>
              <Button type="submit" size="lg" isLoading={isSubmitting}>
                Crear empresa y administrador
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
