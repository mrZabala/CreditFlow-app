import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowLeft, Calculator, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { ANALYST_MAX_LOAN_AMOUNT, AppRoles } from '@/config/permissions';
import { isApiError } from '@/lib/errorNormalizer';
import {
  addMonthsToDateInput,
  formatCurrency,
  formatDate,
  formatPercent,
  toDateInputValue,
} from '@/utils/formatters';
import { Button } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import { PageHeader } from '@/components/common/States';
import { FormField, Input, Select } from '@/components/forms/FormFields';
import { useAuth } from '@/features/auth/AuthContext';
import { useClientsList } from '@/features/clients/hooks';
import { useLoanProducts } from '@/features/loan-products/hooks';
import { useCreateLoan, useLoanApprovalLimit, useSimulateLoan } from '@/features/loans/hooks';
import { createLoanSchema, type CreateLoanFormValues } from '@/features/loans/schemas';
import type { LoanSimulationDto } from '@/features/loans/types';

export function CreateLoanPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const initialClientId = Number(searchParams.get('clientId') ?? 0) || 0;
  const today = toDateInputValue();

  const clientsQuery = useClientsList();
  const productsQuery = useLoanProducts(true);
  const approvalLimitQuery = useLoanApprovalLimit(user?.role === AppRoles.Analyst);
  const simulateMutation = useSimulateLoan();
  const createMutation = useCreateLoan();

  const analystMaxApprovalAmount = approvalLimitQuery.data ?? ANALYST_MAX_LOAN_AMOUNT;

  const [simulation, setSimulation] = useState<LoanSimulationDto | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateLoanFormValues>({
    resolver: zodResolver(createLoanSchema),
    defaultValues: {
      clientId: initialClientId,
      loanProductId: 0,
      principalAmount: 25000,
      termMonths: 12,
      interestRate: '',
      startDate: today,
      firstPaymentDate: addMonthsToDateInput(today, 1),
    },
  });

  const selectedProductId = watch('loanProductId');
  const principalAmount = watch('principalAmount');
  const termMonths = watch('termMonths');
  const interestRate = watch('interestRate');
  const startDate = watch('startDate');

  const selectedProduct = useMemo(
    () => (productsQuery.data ?? []).find((p) => p.id === Number(selectedProductId)),
    [productsQuery.data, selectedProductId],
  );

  const isAnalystOverLimit =
    user?.role === AppRoles.Analyst && Number(principalAmount) > analystMaxApprovalAmount;

  const handleSimulate = async () => {
    setServerError(null);
    if (!selectedProductId || Number(principalAmount) <= 0 || Number(termMonths) < 1) {
      toast.error('Selecciona un producto, un monto mayor que cero y un plazo válido para simular.');
      return;
    }

    try {
      const result = await simulateMutation.mutateAsync({
        loanProductId: Number(selectedProductId),
        principalAmount: Number(principalAmount),
        termMonths: Number(termMonths),
        customInterestRate:
          interestRate === '' || interestRate === undefined ? null : Number(interestRate),
        startDate,
      });
      setSimulation(result);
    } catch (error) {
      setServerError(
        isApiError(error) ? error.message : 'No se pudo simular el cronograma del préstamo.',
      );
    }
  };

  const onSubmit = async (values: CreateLoanFormValues) => {
    setServerError(null);
    try {
      const created = await createMutation.mutateAsync({
        clientId: values.clientId,
        loanProductId: values.loanProductId,
        principalAmount: values.principalAmount,
        termMonths: values.termMonths,
        interestRate:
          values.interestRate === '' || values.interestRate === undefined
            ? null
            : Number(values.interestRate),
        startDate: values.startDate,
        firstPaymentDate: values.firstPaymentDate,
      });
      toast.success(`Préstamo ${created.loanNumber} originado correctamente.`);
      navigate(`/loans/${created.id}`);
    } catch (error) {
      setServerError(isApiError(error) ? error.message : 'No se pudo originar el préstamo.');
    }
  };

  const busy = isSubmitting || createMutation.isPending;

  return (
    <div className="space-y-6">
      <div>
        <Link to="/loans">
          <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />}>
            Volver a préstamos
          </Button>
        </Link>
      </div>

      <PageHeader
        title="Originar nuevo préstamo"
        description="Simula el cronograma real mediante POST /api/loans/simulate y crea el préstamo en cartera."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader title="Parámetros del crédito" />

          {serverError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {serverError}
            </div>
          )}

          {isAnalystOverLimit && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Como <strong>Analyst</strong>, el tope de originación es{' '}
                <strong>{formatCurrency(ANALYST_MAX_LOAN_AMOUNT)}</strong>. Montos superiores
                requieren aprobación de un Administrador.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <FormField id="clientId" label="Cliente" required error={errors.clientId?.message}>
              <Select
                id="clientId"
                hasError={Boolean(errors.clientId)}
                disabled={clientsQuery.isLoading}
                {...register('clientId', { valueAsNumber: true })}
              >
                <option value={0}>Selecciona un cliente</option>
                {(clientsQuery.data ?? [])
                  .filter((c) => c.active)
                  .map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.fullName} ({client.documentNumber}) — Límite{' '}
                      {formatCurrency(client.creditLimit)}
                    </option>
                  ))}
              </Select>
            </FormField>

            <FormField
              id="loanProductId"
              label="Producto crediticio"
              required
              error={errors.loanProductId?.message}
              hint={
                selectedProduct
                  ? `Tasa por defecto: ${formatPercent(selectedProduct.defaultInterestRate)} · Mora: ${formatPercent(selectedProduct.lateFeeRate)} · Plazo: ${selectedProduct.minTermMonths}-${selectedProduct.maxTermMonths} meses`
                  : undefined
              }
            >
              <Select
                id="loanProductId"
                hasError={Boolean(errors.loanProductId)}
                disabled={productsQuery.isLoading}
                {...register('loanProductId', { valueAsNumber: true })}
              >
                <option value={0}>Selecciona un producto activo</option>
                {(productsQuery.data ?? []).map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} ({formatPercent(product.defaultInterestRate)} ·{' '}
                    {product.minTermMonths}-{product.maxTermMonths}m)
                  </option>
                ))}
              </Select>
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="principalAmount"
                label="Monto principal (RD$)"
                required
                error={errors.principalAmount?.message}
              >
                <Input
                  id="principalAmount"
                  type="number"
                  step="0.01"
                  min="1"
                  hasError={Boolean(errors.principalAmount)}
                  {...register('principalAmount')}
                />
              </FormField>

              <FormField
                id="termMonths"
                label="Plazo (meses)"
                required
                error={errors.termMonths?.message}
              >
                <Input
                  id="termMonths"
                  type="number"
                  min={selectedProduct?.minTermMonths ?? 1}
                  max={selectedProduct?.maxTermMonths ?? 360}
                  hasError={Boolean(errors.termMonths)}
                  {...register('termMonths')}
                />
              </FormField>
            </div>

            <FormField
              id="interestRate"
              label="Tasa de interés anual personalizada (%)"
              error={errors.interestRate?.message}
              hint="Opcional. Déjalo vacío para aplicar la tasa por defecto del producto."
            >
              <Input
                id="interestRate"
                type="number"
                step="0.01"
                min="0"
                max="100"
                placeholder={
                  selectedProduct ? String(selectedProduct.defaultInterestRate) : 'Ej. 18.5'
                }
                hasError={Boolean(errors.interestRate)}
                {...register('interestRate')}
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="startDate"
                label="Fecha de desembolso"
                required
                error={errors.startDate?.message}
              >
                <Input
                  id="startDate"
                  type="date"
                  hasError={Boolean(errors.startDate)}
                  {...register('startDate', {
                    onChange: (e) => {
                      const val = e.target.value as string;
                      if (val) setValue('firstPaymentDate', addMonthsToDateInput(val, 1));
                    },
                  })}
                />
              </FormField>

              <FormField
                id="firstPaymentDate"
                label="Primer pago"
                required
                error={errors.firstPaymentDate?.message}
              >
                <Input
                  id="firstPaymentDate"
                  type="date"
                  hasError={Boolean(errors.firstPaymentDate)}
                  {...register('firstPaymentDate')}
                />
              </FormField>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleSimulate()}
                isLoading={simulateMutation.isPending}
                leftIcon={<Calculator className="h-4 w-4" />}
              >
                Simular cronograma
              </Button>
              <Button
                type="submit"
                isLoading={busy}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                Crear préstamo
              </Button>
            </div>
          </form>
        </Card>

        {/* Live Simulation Preview */}
        <Card className="lg:col-span-7">
          <CardHeader
            title="Vista previa del cronograma"
            description="Cálculo oficial retornado por POST /api/loans/simulate"
          />

          {!simulation ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 py-14 px-6 text-center dark:border-slate-700">
              <Calculator className="h-8 w-8 text-slate-400" />
              <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                Haz clic en &quot;Simular cronograma&quot; para previsualizar las cuotas
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Verás la cuota mensual fija, total de intereses y tabla de amortización completa.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-950">
                  <p className="text-xs text-slate-500">Cuota mensual</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(simulation.monthlyPayment)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-950">
                  <p className="text-xs text-slate-500">Total intereses</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatCurrency(simulation.totalInterest)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-950">
                  <p className="text-xs text-slate-500">Total a pagar</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatCurrency(simulation.totalToPay)}
                  </p>
                </div>
              </div>

              <div className="max-h-[420px] overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
                  <thead className="sticky top-0 bg-slate-50 dark:bg-slate-950">
                    <tr>
                      <th className="px-3 py-2.5 text-left font-semibold text-slate-500">#</th>
                      <th className="px-3 py-2.5 text-left font-semibold text-slate-500">
                        Vencimiento
                      </th>
                      <th className="px-3 py-2.5 text-right font-semibold text-slate-500">
                        Capital
                      </th>
                      <th className="px-3 py-2.5 text-right font-semibold text-slate-500">
                        Interés
                      </th>
                      <th className="px-3 py-2.5 text-right font-semibold text-slate-500">
                        Cuota Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums dark:divide-slate-800">
                    {simulation.installments.map((inst) => (
                      <tr key={inst.installmentNumber}>
                        <td className="px-3 py-2 font-mono">{inst.installmentNumber}</td>
                        <td className="px-3 py-2">{formatDate(inst.dueDate)}</td>
                        <td className="px-3 py-2 text-right">
                          {formatCurrency(inst.principalAmount)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {formatCurrency(inst.interestAmount)}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold">
                          {formatCurrency(inst.totalDue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
