import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  CheckCircle2,
  Columns3,
  FileSpreadsheet,
  FileUp,
  Sparkles,
  Split,
  Upload,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { isApiError } from '@/lib/errorNormalizer';
import {
  PORTFOLIO_COLLECTION_TYPE_OPTIONS,
  PortfolioCollectionType,
  SPLIT_STRATEGY_OPTIONS,
  SplitStrategy,
} from '@/types/enums';
import { formatCurrency, formatNumber } from '@/utils/formatters';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { FormField, Input, Select } from '@/components/forms/FormFields';
import { Modal } from '@/components/modals/Modal';
import { useCollectorsList } from '@/features/users/hooks';
import { saveLocalMappingTemplate } from '@/features/portfolios/api';
import {
  useAssignPortfolioBatch,
  useImportPortfolioBatch,
  usePortfolioMappingTemplates,
  usePreviewPortfolioFile,
} from '@/features/portfolios/hooks';
import {
  importPortfolioMetaSchema,
  type ImportPortfolioMetaValues,
} from '@/features/portfolios/schemas';
import {
  CANONICAL_MAPPING_FIELDS,
  PORTFOLIO_CURRENCY_OPTIONS,
  type PortfolioColumnMapping,
  type PortfolioCurrency,
  type PortfolioPreviewResponseDto,
} from '@/features/portfolios/types';
import {
  ACCEPTED_PORTFOLIO_MIME_INPUT,
  calculateEqualSplitPreview,
  isSupportedPortfolioFile,
} from '@/features/portfolios/utils/splitCalculator';

export function ImportPortfolioModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [currency, setCurrency] = useState<PortfolioCurrency>('DOP');
  const [preview, setPreview] = useState<PortfolioPreviewResponseDto | null>(null);
  const [columnMapping, setColumnMapping] = useState<PortfolioColumnMapping>({});
  const [saveTemplateName, setSaveTemplateName] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<number>(0);
  const [selectedCollectorIds, setSelectedCollectorIds] = useState<number[]>([]);
  const [strategy, setStrategy] = useState<SplitStrategy>(SplitStrategy.EqualCount);
  const [serverError, setServerError] = useState<string | null>(null);

  const collectorsQuery = useCollectorsList(open);
  const templatesQuery = usePortfolioMappingTemplates(open);
  const previewMutation = usePreviewPortfolioFile();
  const importMutation = useImportPortfolioBatch();
  const assignMutation = useAssignPortfolioBatch();

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<ImportPortfolioMetaValues>({
    resolver: zodResolver(importPortfolioMetaSchema),
    defaultValues: {
      name: '',
      sourceEntity: '',
      collectionType: PortfolioCollectionType.CompulsiveCollection,
    },
  });

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setSelectedFile(null);
    setCurrency('DOP');
    setPreview(null);
    setColumnMapping({});
    setSaveTemplateName('');
    setSelectedTemplateId(0);
    setSelectedCollectorIds([]);
    setStrategy(SplitStrategy.EqualCount);
    setServerError(null);
    reset({
      name: '',
      sourceEntity: '',
      collectionType: PortfolioCollectionType.CompulsiveCollection,
    });
  }, [open, reset]);

  const collectors = useMemo(() => collectorsQuery.data ?? [], [collectorsQuery.data]);
  const templates = useMemo(() => templatesQuery.data ?? [], [templatesQuery.data]);

  const selectedCollectors = useMemo(
    () => collectors.filter((c) => selectedCollectorIds.includes(c.id)),
    [collectors, selectedCollectorIds],
  );

  const splitPreview = useMemo(
    () =>
      calculateEqualSplitPreview(
        preview?.validRows ?? 0,
        preview?.totalDebtAmount ?? 0,
        selectedCollectors,
      ),
    [preview, selectedCollectors],
  );

  const unmappedExtraColumns = useMemo(() => {
    const detected = preview?.detectedColumns ?? [];
    const mappedSet = new Set(Object.values(columnMapping).filter(Boolean));
    return detected.filter((col) => !mappedSet.has(col));
  }, [preview?.detectedColumns, columnMapping]);

  const handleApplyTemplate = (templateId: number) => {
    setSelectedTemplateId(templateId);
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    setValue('sourceEntity', tpl.sourceEntity);
    setCurrency(tpl.currency);
    setColumnMapping({ ...tpl.columnMapping });
    toast.info(`Plantilla "${tpl.name}" aplicada.`);
  };

  const handleFileChange = (file: File | null) => {
    setServerError(null);
    setPreview(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!isSupportedPortfolioFile(file.name)) {
      setServerError('Formato no soportado. Usa archivos CSV, Excel (.xlsx, .xls), TXT o PDF.');
      return;
    }
    setSelectedFile(file);
  };

  const handleAnalyzeFile = async () => {
    setServerError(null);
    if (!selectedFile) {
      setServerError('Debes seleccionar un archivo de data (CSV, Excel, TXT o PDF).');
      return;
    }
    try {
      const result = await previewMutation.mutateAsync(selectedFile);
      setPreview(result);
      // Merge template mapping if chosen, otherwise use server auto-suggested mapping
      if (selectedTemplateId === 0 && result.suggestedMapping) {
        setColumnMapping(result.suggestedMapping);
      }
      setStep(2);
    } catch (error) {
      setServerError(
        isApiError(error)
          ? error.message
          : 'No se pudo analizar el archivo en el servidor.',
      );
    }
  };

  const toggleCollector = (id: number) => {
    setSelectedCollectorIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleAllCollectors = () => {
    if (selectedCollectorIds.length === collectors.length) {
      setSelectedCollectorIds([]);
    } else {
      setSelectedCollectorIds(collectors.map((c) => c.id));
    }
  };

  const handleConfirmImport = async () => {
    if (!selectedFile) return;
    setServerError(null);
    const meta = getValues();
    try {
      // Save reusable template locally if requested (BE exposes GET/DELETE templates only)
      if (saveTemplateName.trim() && Object.keys(columnMapping).length > 0) {
        saveLocalMappingTemplate({
          name: saveTemplateName.trim(),
          sourceEntity: meta.sourceEntity,
          currency,
          columnMapping,
        });
      }

      // 1. Import batch via POST /api/portfolios/import (exact multipart fields)
      const created = await importMutation.mutateAsync({
        file: selectedFile,
        name: meta.name,
        sourceEntity: meta.sourceEntity,
        currency,
        collectionType: meta.collectionType,
        columnMapping,
      });

      // 2. If collectors were selected, chain POST /api/portfolios/{id}/assign
      if (selectedCollectorIds.length > 0) {
        const assigned = await assignMutation.mutateAsync({
          batchId: created.id,
          payload: {
            collectorIds: selectedCollectorIds,
            strategy,
            onlyUnassigned: true,
          },
        });
        toast.success(
          `Cartera ${created.batchCode} importada y ${assigned.assignedTotal} cuenta(s) divididas entre ${selectedCollectorIds.length} gestor(es).`,
        );
      } else {
        toast.success(
          `Cartera ${created.batchCode} importada (${created.validRecords} cuentas) pendiente de asignación.`,
        );
      }
      onClose();
    } catch (error) {
      setServerError(isApiError(error) ? error.message : 'No se pudo importar la cartera.');
    }
  };

  const busy = previewMutation.isPending || importMutation.isPending || assignMutation.isPending;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Importador Universal de Carteras (Multi-Entidad)"
      description="Compatible con cualquier banco, financiera, cooperativa o comercio. Mapea columnas dinámicamente sin perder datos extra."
      size="xl"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <div>
            {step > 1 && (
              <Button
                variant="ghost"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                disabled={busy}
              >
                ← Atrás
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={onClose} disabled={busy}>
              Cancelar
            </Button>
            {step === 1 && (
              <Button
                type="submit"
                form="import-meta-form"
                isLoading={previewMutation.isPending}
                leftIcon={<FileUp className="h-4 w-4" />}
              >
                Analizar y Contar Data
              </Button>
            )}
            {step === 2 && (
              <Button
                onClick={() => setStep(3)}
                disabled={!preview || preview.validRows === 0}
                leftIcon={<Split className="h-4 w-4" />}
              >
                Continuar a Asignación →
              </Button>
            )}
            {step === 3 && (
              <Button
                onClick={() => void handleConfirmImport()}
                isLoading={importMutation.isPending}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                {selectedCollectorIds.length > 0
                  ? `Importar y Dividir (${selectedCollectorIds.length} gestores)`
                  : 'Importar sin asignar todavía'}
              </Button>
            )}
          </div>
        </div>
      }
    >
      {/* Stepper */}
      <div className="mb-5 grid grid-cols-3 gap-2 text-xs">
        {[
          { num: 1, label: '1. Entidad, Moneda y Archivo' },
          { num: 2, label: '2. Conteo y Mapeo Universal' },
          { num: 3, label: '3. División Equitativa' },
        ].map((item) => (
          <div
            key={item.num}
            className={`rounded-xl border px-3 py-2 font-semibold text-center transition-colors ${
              step === item.num
                ? 'border-[#002F6C] bg-[#002F6C]/10 text-[#002F6C] dark:border-[#0098A6] dark:bg-[#0098A6]/15 dark:text-[#38D4E2]'
                : step > item.num
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
                  : 'border-slate-200 text-slate-400 dark:border-slate-800'
            }`}
          >
            {item.label}
          </div>
        ))}
      </div>

      {serverError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {serverError}
        </div>
      )}

      {/* STEP 1 */}
      {step === 1 && (
        <form
          id="import-meta-form"
          onSubmit={handleSubmit(() => void handleAnalyzeFile())}
          className="space-y-5"
          noValidate
        >
          {templates.length > 0 && (
            <div className="rounded-xl border border-[#0098A6]/30 bg-[#0098A6]/5 p-3.5">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#002F6C] dark:text-[#38D4E2]">
                <Sparkles className="h-3.5 w-3.5 text-[#F2A900]" />
                Plantilla guardada de entidad (opcional)
              </label>
              <Select
                aria-label="Seleccionar plantilla de mapeo"
                value={selectedTemplateId}
                onChange={(e) => handleApplyTemplate(Number(e.target.value))}
              >
                <option value={0}>Detección automática de columnas (cualquier formato)</option>
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} — {tpl.sourceEntity} ({tpl.currency})
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="imp-sourceEntity"
              label="Banco / Entidad / Comercio Cedente"
              required
              error={errors.sourceEntity?.message}
              hint="Cualquier entidad: banco, financiera, cooperativa, telecom o retail."
            >
              <Input
                id="imp-sourceEntity"
                placeholder="Ej. Banco Popular, BHD, Banreservas, Cooperativa..."
                hasError={Boolean(errors.sourceEntity)}
                {...register('sourceEntity')}
              />
            </FormField>

            <FormField
              id="imp-collectionType"
              label="Tipo de Cartera / Gestión"
              required
              error={errors.collectionType?.message}
            >
              <Select
                id="imp-collectionType"
                hasError={Boolean(errors.collectionType)}
                {...register('collectionType', { valueAsNumber: true })}
              >
                {PORTFOLIO_COLLECTION_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField
              id="imp-name"
              label="Nombre del Lote / Cartera"
              required
              error={errors.name?.message}
            >
              <Input
                id="imp-name"
                placeholder="Ej. Tarjetas Vencidas +90 días — Dic 2026"
                hasError={Boolean(errors.name)}
                {...register('name')}
              />
            </FormField>

            <FormField id="imp-currency" label="Moneda de la Cartera" required>
              <Select
                id="imp-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as PortfolioCurrency)}
              >
                {PORTFOLIO_CURRENCY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
              Archivo de Data <span className="text-rose-500">*</span>
            </label>
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileChange(e.dataTransfer.files?.[0] ?? null);
              }}
              className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-8 text-center transition-colors hover:border-[#0098A6] hover:bg-[#0098A6]/5 dark:border-slate-700 dark:bg-slate-950/60"
            >
              <Upload className="h-8 w-8 text-[#002F6C] dark:text-[#0098A6]" />
              {selectedFile ? (
                <div className="mt-3">
                  <p className="font-semibold text-slate-900 dark:text-white">{selectedFile.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {(selectedFile.size / 1024).toFixed(1)} KB · Haz clic para cambiar archivo
                  </p>
                </div>
              ) : (
                <div className="mt-3">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Arrastra cualquier archivo de cartera aquí o haz clic para seleccionar
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Formatos soportados: <strong>CSV, Excel (.xlsx / .xls), TXT y PDF</strong>
                  </p>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                aria-label="Archivo de cartera"
                accept={ACCEPTED_PORTFOLIO_MIME_INPUT}
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                className="hidden"
              />
            </div>
          </div>
        </form>
      )}

      {/* STEP 2: Count + Universal Column Mapping */}
      {step === 2 && preview && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
              <p className="text-xs text-slate-500">Registros detectados</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#002F6C] dark:text-white">
                {formatNumber(preview.totalRowsDetected)}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
              <p className="text-xs text-emerald-700 dark:text-emerald-300">Válidos para asignar</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                {formatNumber(preview.validRows)}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/20">
              <p className="text-xs text-amber-800 dark:text-amber-300">Duplicados / Inválidos</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-amber-800 dark:text-amber-300">
                {formatNumber(preview.duplicateRows + preview.invalidRows)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
              <p className="text-xs text-slate-500">Deuda total ({currency})</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#0098A6]">
                {formatCurrency(preview.totalDebtAmount, currency)}
              </p>
            </div>
          </div>

          {preview.warnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4" />
                Advertencias de análisis ({preview.warnings.length})
              </div>
              <ul className="mt-1.5 list-disc pl-5 space-y-0.5">
                {preview.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Universal Column Mapping Grid */}
          {preview.detectedColumns.length > 0 && (
            <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Columns3 className="h-4 w-4 text-[#002F6C] dark:text-[#0098A6]" />
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Mapeo Universal de Columnas ({preview.fileType.toUpperCase()})
                  </h4>
                </div>
                <span className="text-xs text-slate-500">
                  Ajusta cualquier columna si la entidad usa encabezados propios
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {CANONICAL_MAPPING_FIELDS.map((field) => (
                  <div key={field.key} className="space-y-1">
                    <label
                      htmlFor={`map-${field.key}`}
                      className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                    >
                      {field.label}
                      {field.required && <span className="text-rose-500"> *</span>}
                    </label>
                    <Select
                      id={`map-${field.key}`}
                      value={columnMapping[field.key] ?? ''}
                      onChange={(e) =>
                        setColumnMapping((prev) => ({
                          ...prev,
                          [field.key]: e.target.value || undefined,
                        }))
                      }
                      className="py-1.5 text-xs"
                    >
                      <option value="">— Auto / No mapear —</option>
                      {preview.detectedColumns.map((col) => (
                        <option key={col} value={col}>
                          {col}
                        </option>
                      ))}
                    </Select>
                  </div>
                ))}
              </div>

              {unmappedExtraColumns.length > 0 && (
                <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950">
                  <p className="font-semibold text-slate-700 dark:text-slate-200">
                    Columnas adicionales preservadas automáticamente en la ficha del deudor (
                    {unmappedExtraColumns.length}):
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {unmappedExtraColumns.map((col) => (
                      <Badge key={col} tone="info">
                        {col}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-4">
                <FormField
                  id="saveTemplateName"
                  label="Guardar como plantilla reutilizable (opcional)"
                  hint="Si este banco te enviará archivos con el mismo formato cada mes, ponle un nombre aquí."
                >
                  <Input
                    id="saveTemplateName"
                    placeholder="Ej. Formato Tarjetas Banco X"
                    value={saveTemplateName}
                    onChange={(e) => setSaveTemplateName(e.target.value)}
                  />
                </FormField>
              </div>
            </div>
          )}

          {preview.sampleRows.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-950">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold text-slate-500">#</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-500">Documento</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-500">Deudor</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-500">Cuenta/Tarjeta</th>
                    <th className="px-3 py-2 text-right font-semibold text-slate-500">Deuda</th>
                    <th className="px-3 py-2 text-right font-semibold text-slate-500">Atraso</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-500">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums dark:divide-slate-800">
                  {preview.sampleRows.slice(0, 8).map((row) => (
                    <tr key={row.rowNumber}>
                      <td className="px-3 py-2 font-mono">{row.rowNumber}</td>
                      <td className="px-3 py-2 font-mono">{row.documentNumber}</td>
                      <td className="px-3 py-2 font-medium">{row.debtorName}</td>
                      <td className="px-3 py-2 font-mono">{row.externalAccountNumber}</td>
                      <td className="px-3 py-2 text-right font-semibold">
                        {formatCurrency(row.totalDebt, currency)}
                      </td>
                      <td className="px-3 py-2 text-right">{row.daysPastDue} d</td>
                      <td className="px-3 py-2">
                        <Badge tone={row.isValid ? 'success' : 'danger'}>
                          {row.isValid ? 'Válido' : row.validationError || 'Inválido'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* STEP 3: Select Collectors & Equal Split */}
      {step === 3 && preview && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-950">
            <div className="flex items-center gap-3">
              <FileSpreadsheet className="h-5 w-5 text-[#002F6C] dark:text-[#0098A6]" />
              <div className="text-sm">
                <p className="font-semibold text-slate-900 dark:text-white">
                  {formatNumber(preview.validRows)} cuentas válidas ·{' '}
                  {formatCurrency(preview.totalDebtAmount, currency)}
                </p>
                <p className="text-xs text-slate-500">
                  Selecciona los gestores (Collectors) para dividir la data en partes iguales
                </p>
              </div>
            </div>

            <div className="w-full sm:w-72">
              <Select
                aria-label="Estrategia de división"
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
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="space-y-2 lg:col-span-5">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-[#0098A6]" />
                  Gestores activos ({collectors.length})
                </h4>
                {collectors.length > 0 && (
                  <button
                    type="button"
                    onClick={toggleAllCollectors}
                    className="text-xs font-semibold text-[#002F6C] hover:underline dark:text-[#0098A6] cursor-pointer"
                  >
                    {selectedCollectorIds.length === collectors.length
                      ? 'Deseleccionar todos'
                      : 'Seleccionar todos'}
                  </button>
                )}
              </div>

              {collectorsQuery.isLoading ? (
                <p className="text-xs text-slate-500">Cargando gestores...</p>
              ) : collectors.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700">
                  No hay usuarios activos con rol <strong>Collector</strong>. Puedes importar el
                  lote ahora y asignarlo luego tras crear gestores en <strong>Usuarios</strong>.
                </div>
              ) : (
                <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                  {collectors.map((collector) => {
                    const checked = selectedCollectorIds.includes(collector.id);
                    return (
                      <label
                        key={collector.id}
                        className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 text-sm transition-colors ${
                          checked
                            ? 'border-[#002F6C] bg-[#002F6C]/5 dark:border-[#0098A6] dark:bg-[#0098A6]/10'
                            : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleCollector(collector.id)}
                            className="h-4 w-4 rounded border-slate-300 text-[#002F6C] focus:ring-[#002F6C]"
                          />
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {collector.fullName}
                            </p>
                            <p className="text-xs text-slate-500">@{collector.username}</p>
                          </div>
                        </div>
                        <span className="text-xs text-slate-500 tabular-nums">
                          Carga: <strong>{collector.activeAssignedAccounts}</strong>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-7">
              <h4 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">
                Vista previa de distribución equitativa
              </h4>
              {splitPreview.length === 0 ? (
                <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-slate-700">
                  Marca uno o más gestores a la izquierda para calcular automáticamente cuántas
                  cuentas recibirá cada uno en partes iguales.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="min-w-full divide-y divide-slate-200 text-xs tabular-nums dark:divide-slate-800">
                    <thead className="bg-slate-50 dark:bg-slate-950">
                      <tr>
                        <th className="px-3 py-2.5 text-left font-semibold text-slate-500">
                          Gestor
                        </th>
                        <th className="px-3 py-2.5 text-right font-semibold text-slate-500">
                          Carga Actual
                        </th>
                        <th className="px-3 py-2.5 text-right font-semibold text-[#002F6C] dark:text-[#38D4E2]">
                          Recibirá
                        </th>
                        <th className="px-3 py-2.5 text-right font-semibold text-slate-500">
                          Monto Estimado
                        </th>
                        <th className="px-3 py-2.5 text-right font-semibold text-slate-500">
                          Total Final
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {splitPreview.map((row) => (
                        <tr key={row.collectorId}>
                          <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-white">
                            {row.collectorName}
                          </td>
                          <td className="px-3 py-2.5 text-right text-slate-500">
                            {formatNumber(row.currentLoad)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold text-[#0098A6]">
                            +{formatNumber(row.willReceiveAccounts)}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {formatCurrency(row.estimatedDebt, currency)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold">
                            {formatNumber(row.projectedTotalLoad)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
