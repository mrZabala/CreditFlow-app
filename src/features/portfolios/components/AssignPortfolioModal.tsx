import { useEffect, useMemo, useState } from 'react';
import { Split } from 'lucide-react';
import { toast } from 'sonner';
import { isApiError } from '@/lib/errorNormalizer';
import { SPLIT_STRATEGY_OPTIONS, SplitStrategy } from '@/types/enums';
import { formatCurrency, formatNumber } from '@/utils/formatters';
import { Button } from '@/components/common/Button';
import { Input, Select } from '@/components/forms/FormFields';
import { Modal } from '@/components/modals/Modal';
import { useCollectorsList } from '@/features/users/hooks';
import { useAssignPortfolioBatch } from '@/features/portfolios/hooks';
import type { PortfolioBatchDto } from '@/features/portfolios/types';
import { calculateEqualSplitPreview } from '@/features/portfolios/utils/splitCalculator';

export function AssignPortfolioModal({
  open,
  onClose,
  batch,
}: {
  open: boolean;
  onClose: () => void;
  batch: PortfolioBatchDto | null;
}) {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [strategy, setStrategy] = useState<SplitStrategy>(SplitStrategy.EqualCount);
  const [onlyUnassigned, setOnlyUnassigned] = useState(true);
  const [maxAccountsInput, setMaxAccountsInput] = useState('');
  const [serverError, setServerError] = useState<string | null>(null);

  const collectorsQuery = useCollectorsList(open);
  const assignMutation = useAssignPortfolioBatch();

  useEffect(() => {
    if (!open || !batch) return;
    setSelectedIds([]);
    setStrategy(SplitStrategy.EqualCount);
    setOnlyUnassigned(batch.unassignedRecords > 0);
    setMaxAccountsInput('');
    setServerError(null);
  }, [open, batch]);

  const collectors = useMemo(() => collectorsQuery.data ?? [], [collectorsQuery.data]);
  const selectedCollectors = useMemo(
    () => collectors.filter((c) => selectedIds.includes(c.id)),
    [collectors, selectedIds],
  );

  const availableCount = batch
    ? onlyUnassigned
      ? batch.unassignedRecords
      : batch.validRecords
    : 0;
  const parsedMax = Number(maxAccountsInput);
  const targetCount =
    maxAccountsInput.trim() !== '' && Number.isFinite(parsedMax) && parsedMax > 0
      ? Math.min(availableCount, Math.floor(parsedMax))
      : availableCount;

  const splitRows = useMemo(
    () =>
      calculateEqualSplitPreview(
        targetCount,
        batch?.totalDebtAmount ?? 0,
        selectedCollectors,
      ),
    [targetCount, batch?.totalDebtAmount, selectedCollectors],
  );

  const handleAssign = async () => {
    if (!batch) return;
    if (selectedIds.length === 0) {
      setServerError('Selecciona al menos un gestor (Collector) para dividir la cartera.');
      return;
    }
    setServerError(null);
    try {
      const result = await assignMutation.mutateAsync({
        batchId: batch.id,
        payload: {
          collectorIds: selectedIds,
          strategy,
          onlyUnassigned,
          maxAccountsToAssign:
            maxAccountsInput.trim() !== '' && Number.isFinite(parsedMax) && parsedMax > 0
              ? Math.floor(parsedMax)
              : null,
        },
      });
      toast.success(
        `${result.assignedTotal} cuentas distribuidas en partes iguales entre ${selectedIds.length} gestor(es).`,
      );
      onClose();
    } catch (error) {
      setServerError(isApiError(error) ? error.message : 'No se pudo asignar la cartera.');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={batch ? `Dividir y Asignar · ${batch.name}` : 'Asignar cartera'}
      description="Selecciona los gestores que trabajarán esta cartera y divídela automáticamente en partes iguales."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={assignMutation.isPending}>
            Cancelar
          </Button>
          <Button
            onClick={() => void handleAssign()}
            isLoading={assignMutation.isPending}
            disabled={selectedIds.length === 0 || targetCount === 0}
            leftIcon={<Split className="h-4 w-4" />}
          >
            Confirmar asignación equitativa
          </Button>
        </>
      }
    >
      {batch && (
        <div className="space-y-4">
          {serverError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {serverError}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Estrategia de reparto
              </label>
              <Select
                value={strategy}
                onChange={(e) => setStrategy(Number(e.target.value) as SplitStrategy)}
              >
                {SPLIT_STRATEGY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Cantidad específica (opcional)
              </label>
              <Input
                type="number"
                min={1}
                max={availableCount || undefined}
                placeholder={`Todas (${availableCount})`}
                value={maxAccountsInput}
                onChange={(e) => setMaxAccountsInput(e.target.value)}
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyUnassigned}
                  onChange={(e) => setOnlyUnassigned(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#002F6C]"
                />
                Solo sin asignar ({batch.unassignedRecords} de {batch.validRecords})
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Gestores disponibles ({collectors.length})
              </span>
              <button
                type="button"
                onClick={() =>
                  setSelectedIds(
                    selectedIds.length === collectors.length ? [] : collectors.map((c) => c.id),
                  )
                }
                className="font-semibold text-[#002F6C] hover:underline dark:text-[#0098A6] cursor-pointer"
              >
                {selectedIds.length === collectors.length ? 'Limpiar selección' : 'Seleccionar todos'}
              </button>
            </div>
            <div className="grid max-h-48 gap-2 overflow-y-auto sm:grid-cols-2">
              {collectors.map((c) => {
                const checked = selectedIds.includes(c.id);
                return (
                  <label
                    key={c.id}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border p-2.5 text-xs ${
                      checked
                        ? 'border-[#002F6C] bg-[#002F6C]/5 dark:border-[#0098A6] dark:bg-[#0098A6]/10'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id],
                          )
                        }
                        className="h-4 w-4 rounded border-slate-300 text-[#002F6C]"
                      />
                      <span className="font-medium">{c.fullName}</span>
                    </span>
                    <span className="text-slate-500 tabular-nums">({c.activeAssignedAccounts})</span>
                  </label>
                );
              })}
            </div>
          </div>

          {splitRows.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="min-w-full divide-y divide-slate-200 text-xs tabular-nums dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-950">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold text-slate-500">Gestor</th>
                    <th className="px-3 py-2 text-right font-semibold text-[#0098A6]">
                      Cuentas a recibir
                    </th>
                    <th className="px-3 py-2 text-right font-semibold text-slate-500">
                      Monto estimado
                    </th>
                    <th className="px-3 py-2 text-right font-semibold text-slate-500">
                      Carga proyectada
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {splitRows.map((row) => (
                    <tr key={row.collectorId}>
                      <td className="px-3 py-2 font-medium">{row.collectorName}</td>
                      <td className="px-3 py-2 text-right font-bold text-[#0098A6]">
                        +{formatNumber(row.willReceiveAccounts)}
                      </td>
                      <td className="px-3 py-2 text-right">{formatCurrency(row.estimatedDebt)}</td>
                      <td className="px-3 py-2 text-right font-semibold">
                        {formatNumber(row.projectedTotalLoad)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
