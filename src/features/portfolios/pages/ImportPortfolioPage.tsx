import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  ArrowLeft,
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
import { Card } from '@/components/common/Card';
import { PageHeader } from '@/components/common/States';
import { FormField, Input, Select } from '@/components/forms/FormFields';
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

export function ImportPortfolioPage() {
  const navigate = useNavigate();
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

  const collectorsQuery = useCollectorsList(true);
  const templatesQuery = usePortfolioMappingTemplates(true);
  const previewMutation = usePreviewPortfolioFile();
  const importMutation = useImportPortfolioBatch();
  const assignMutation = useAssignPortfolioBatch();

  const {
    register,
    handleSubmit,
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
    toast.info(`Formato guardado "${tpl.name}" aplicado.`);
  };

  const handleFileChange = (file: File | null) => {
    setServerError(null);
    setPreview(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!isSupportedPortfolioFile(file.name)) {
      setServerError('Este tipo de archivo no es compatible. Usa Excel (.xlsx o .xls), CSV, texto o PDF.');
      return;
    }
    setSelectedFile(file);
  };

  const handleAnalyzeFile = async () => {
    setServerError(null);
    if (!selectedFile) {
      setServerError('Selecciona primero el archivo de la cartera.');
      return;
    }
    try {
      const result = await previewMutation.mutateAsync(selectedFile);
      setPreview(result);

      if (selectedTemplateId === 0 && result.suggestedMapping) {
        setColumnMapping(result.suggestedMapping);
      }
      setStep(2);
    } catch (error) {
      setServerError(
        isApiError(error)
          ? error.message
          : 'No se pudo leer el archivo. Revisa que no esté dañado o protegido con contraseña.',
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
      if (saveTemplateName.trim() && Object.keys(columnMapping).length > 0) {
        saveLocalMappingTemplate({
          name: saveTemplateName.trim(),
          sourceEntity: meta.sourceEntity,
          currency,
          columnMapping,
        });
      }

      const created = await importMutation.mutateAsync({
        file: selectedFile,
        name: meta.name,
        sourceEntity: meta.sourceEntity,
        currency,
        collectionType: meta.collectionType,
        columnMapping,
      });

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
          `Cartera ${created.batchCode} cargada y ${assigned.assignedTotal} cuenta(s) repartidas entre ${selectedCollectorIds.length} agente(s).`,
        );
      } else {
        toast.success(
          `Cartera ${created.batchCode} cargada con ${created.validRecords} cuentas listas para asignar.`,
        );
      }
      navigate(`/portfolios/${created.id}`);
    } catch (error) {
      setServerError(isApiError(error) ? error.message : 'No se pudo guardar la cartera.');
    }
  };

  const busy = previewMutation.isPending || importMutation.isPending || assignMutation.isPending;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subir Nueva Cartera"
        description="Carga el archivo de cualquier banco, financiera, cooperativa o comercio, revisa sus cuentas y repártelas entre tus agentes."
        actions={
          <Link to="/portfolios">
            <Button variant="outline" leftIcon={<ArrowLeft className="h-4 w-4" />}>
              Volver a Carteras
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-sm">
        {[
          { num: 1, label: '1. Datos y archivo de cartera' },
          { num: 2, label: '2. Revisión y columnas' },
          { num: 3, label: '3. Reparto entre agentes' },
        ].map((item) => (
          <div
            key={item.num}
            className={`rounded-xl border px-4 py-3 font-semibold text-center transition-colors ${
              step === item.num
                ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A] dark:border-[#3B82F6] dark:bg-[#223049] dark:text-[#BFDBFE]'
                : step > item.num
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
                  : 'border-slate-200 bg-white text-slate-400 dark:border-slate-800 dark:bg-[#1C2331]'
            }`}
          >
            {item.label}
          </div>
        ))}
      </div>

      {serverError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {serverError}
        </div>
      )}

      <Card>
        {step === 1 && (
          <form
            id="import-meta-form"
            onSubmit={handleSubmit(() => void handleAnalyzeFile())}
            className="space-y-6"
            noValidate
          >
            {templates.length > 0 && (
              <div className="rounded-xl border border-[#2583EB]/30 bg-[#EFF6FF]/60 p-4 dark:border-[#2A3446] dark:bg-[#223049]/50">
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A] dark:text-[#BFDBFE]">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                  Usar un formato guardado (opcional)
                </label>
                <Select
                  aria-label="Seleccionar formato guardado"
                  value={selectedTemplateId}
                  onChange={(e) => handleApplyTemplate(Number(e.target.value))}
                >
                  <option value={0}>Reconocer columnas automáticamente</option>
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name} — {tpl.sourceEntity} ({tpl.currency})
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <div className="grid gap-5 md:grid-cols-2">
              <FormField
                id="imp-sourceEntity"
                label="Banco, financiera o comercio"
                required
                error={errors.sourceEntity?.message}
                hint="Escribe el nombre de la empresa dueña de esta cartera."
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
                label="Tipo de gestión"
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
                label="Nombre de la cartera"
                required
                error={errors.name?.message}
              >
                <Input
                  id="imp-name"
                  placeholder="Ej. Tarjetas vencidas más de 90 días — Diciembre 2026"
                  hasError={Boolean(errors.name)}
                  {...register('name')}
                />
              </FormField>

              <FormField id="imp-currency" label="Moneda" required>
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
              <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">
                Archivo de cartera <span className="text-rose-500">*</span>
              </label>
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileChange(e.dataTransfer.files?.[0] ?? null);
                }}
                className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center transition-colors hover:border-[#1D4ED8] hover:bg-[#EFF6FF]/50 dark:border-slate-700 dark:bg-[#141923]"
              >
                <Upload className="h-10 w-10 text-[#1D4ED8] dark:text-[#60A5FA]" />
                {selectedFile ? (
                  <div className="mt-3">
                    <p className="text-base font-semibold text-slate-900 dark:text-white">
                      {selectedFile.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {(selectedFile.size / 1024).toFixed(1)} KB · Haz clic si deseas cambiar el archivo
                    </p>
                  </div>
                ) : (
                  <div className="mt-3">
                    <p className="text-base font-semibold text-slate-800 dark:text-slate-200">
                      Arrastra el archivo aquí o haz clic para buscarlo en tu computadora
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Acepta archivos de <strong>Excel (.xlsx / .xls), CSV, texto (.txt) y PDF</strong>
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

        {step === 2 && preview && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#141923]">
                <p className="text-xs text-slate-500">Cuentas encontradas</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatNumber(preview.totalRowsDetected)}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                <p className="text-xs text-emerald-700 dark:text-emerald-300">Listas para cargar</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                  {formatNumber(preview.validRows)}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
                <p className="text-xs text-amber-800 dark:text-amber-300">Repetidas o con error</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-amber-800 dark:text-amber-300">
                  {formatNumber(preview.duplicateRows + preview.invalidRows)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#141923]">
                <p className="text-xs text-slate-500">Monto total ({currency})</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[#1D4ED8] dark:text-[#60A5FA]">
                  {formatCurrency(preview.totalDebtAmount, currency)}
                </p>
              </div>
            </div>

            {preview.warnings.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4" />
                  Avisos encontrados al leer el archivo ({preview.warnings.length})
                </div>
                <ul className="mt-1.5 list-disc pl-5 space-y-0.5">
                  {preview.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            {preview.detectedColumns.length > 0 && (
              <div className="rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Columns3 className="h-4 w-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Relación de columnas del archivo
                    </h4>
                  </div>
                  <span className="text-xs text-slate-500">
                    Verifica que cada dato corresponda a la columna correcta de tu archivo
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                        <option value="">— Automático / No usar —</option>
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
                  <div className="mt-4 rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-[#141923]">
                    <p className="font-semibold text-slate-700 dark:text-slate-200">
                      Columnas adicionales que también se guardarán en la ficha del cliente (
                      {unmappedExtraColumns.length}):
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {unmappedExtraColumns.map((col) => (
                        <Badge key={col} tone="info">
                          {col}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-4 max-w-md">
                  <FormField
                    id="saveTemplateName"
                    label="Guardar este formato para próximas cargas (opcional)"
                    hint="Útil si este banco envía archivos iguales todos los meses."
                  >
                    <Input
                      id="saveTemplateName"
                      placeholder="Ej. Formato mensual Banco Popular"
                      value={saveTemplateName}
                      onChange={(e) => setSaveTemplateName(e.target.value)}
                    />
                  </FormField>
                </div>
              </div>
            )}

            {preview.sampleRows.length > 0 && (
              <div>
                <h4 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">
                  Vista previa de las primeras cuentas
                </h4>
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
                    <thead className="bg-slate-50 dark:bg-[#141923]">
                      <tr>
                        <th className="px-3 py-2.5 text-left font-semibold text-slate-500">Fila</th>
                        <th className="px-3 py-2.5 text-left font-semibold text-slate-500">Documento</th>
                        <th className="px-3 py-2.5 text-left font-semibold text-slate-500">Cliente</th>
                        <th className="px-3 py-2.5 text-left font-semibold text-slate-500">Cuenta o tarjeta</th>
                        <th className="px-3 py-2.5 text-right font-semibold text-slate-500">Deuda</th>
                        <th className="px-3 py-2.5 text-right font-semibold text-slate-500">Días de atraso</th>
                        <th className="px-3 py-2.5 text-left font-semibold text-slate-500">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums dark:divide-slate-800">
                      {preview.sampleRows.slice(0, 12).map((row) => (
                        <tr key={row.rowNumber}>
                          <td className="px-3 py-2 font-mono">{row.rowNumber}</td>
                          <td className="px-3 py-2 font-mono">{row.documentNumber}</td>
                          <td className="px-3 py-2 font-medium">{row.debtorName}</td>
                          <td className="px-3 py-2 font-mono">{row.externalAccountNumber}</td>
                          <td className="px-3 py-2 text-right font-semibold">
                            {formatCurrency(row.totalDebt, currency)}
                          </td>
                          <td className="px-3 py-2 text-right">{row.daysPastDue} días</td>
                          <td className="px-3 py-2">
                            <Badge tone={row.isValid ? 'success' : 'danger'}>
                              {row.isValid ? 'Correcto' : row.validationError || 'Con error'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {step === 3 && preview && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-slate-50 p-4 dark:bg-[#141923]">
              <div className="flex items-center gap-3">
                <FileSpreadsheet className="h-5 w-5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                <div className="text-sm">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {formatNumber(preview.validRows)} cuentas válidas ·{' '}
                    {formatCurrency(preview.totalDebtAmount, currency)}
                  </p>
                  <p className="text-xs text-slate-500">
                    Elige los agentes que recibirán estas cuentas en partes iguales
                  </p>
                </div>
              </div>

              <div className="w-full sm:w-80">
                <Select
                  aria-label="Forma de reparto"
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

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-2.5 lg:col-span-5">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
                    Agentes disponibles ({collectors.length})
                  </h4>
                  {collectors.length > 0 && (
                    <button
                      type="button"
                      onClick={toggleAllCollectors}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline dark:text-[#60A5FA] cursor-pointer"
                    >
                      {selectedCollectorIds.length === collectors.length
                        ? 'Quitar selección'
                        : 'Seleccionar todos'}
                    </button>
                  )}
                </div>

                {collectorsQuery.isLoading ? (
                  <p className="text-xs text-slate-500">Cargando agentes...</p>
                ) : collectors.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700">
                    No hay agentes activos todavía. Puedes guardar la cartera ahora y asignarla más
                    tarde desde la lista de carteras.
                  </div>
                ) : (
                  <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                    {collectors.map((collector) => {
                      const checked = selectedCollectorIds.includes(collector.id);
                      return (
                        <label
                          key={collector.id}
                          className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 text-sm transition-colors ${
                            checked
                              ? 'border-[#1D4ED8] bg-[#EFF6FF] dark:border-[#3B82F6] dark:bg-[#223049]'
                              : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCollector(collector.id)}
                              className="h-4 w-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                            />
                            <div>
                              <p className="font-semibold text-slate-900 dark:text-white">
                                {collector.fullName}
                              </p>
                              <p className="text-xs text-slate-500">@{collector.username}</p>
                            </div>
                          </div>
                          <span className="text-xs text-slate-500 tabular-nums">
                            Casos actuales: <strong>{collector.activeAssignedAccounts}</strong>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="lg:col-span-7">
                <h4 className="mb-2.5 text-sm font-semibold text-slate-900 dark:text-white">
                  Resumen de cómo quedará el reparto
                </h4>
                {splitPreview.length === 0 ? (
                  <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
                    Marca uno o más agentes a la izquierda para ver cuántas cuentas recibirá cada uno.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="min-w-full divide-y divide-slate-200 text-xs tabular-nums dark:divide-slate-800">
                      <thead className="bg-slate-50 dark:bg-[#141923]">
                        <tr>
                          <th className="px-3 py-2.5 text-left font-semibold text-slate-500">
                            Agente
                          </th>
                          <th className="px-3 py-2.5 text-right font-semibold text-slate-500">
                            Casos actuales
                          </th>
                          <th className="px-3 py-2.5 text-right font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                            Recibirá
                          </th>
                          <th className="px-3 py-2.5 text-right font-semibold text-slate-500">
                            Monto estimado
                          </th>
                          <th className="px-3 py-2.5 text-right font-semibold text-slate-500">
                            Total final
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
                            <td className="px-3 py-2.5 text-right font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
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

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
          <div>
            {step > 1 && (
              <Button
                variant="ghost"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                disabled={busy}
              >
                ← Paso anterior
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <Button variant="outline" onClick={() => navigate('/portfolios')} disabled={busy}>
              Cancelar
            </Button>
            {step === 1 && (
              <Button
                type="submit"
                form="import-meta-form"
                isLoading={previewMutation.isPending}
                leftIcon={<FileUp className="h-4 w-4" />}
              >
                Revisar archivo
              </Button>
            )}
            {step === 2 && (
              <Button
                onClick={() => setStep(3)}
                disabled={!preview || preview.validRows === 0}
                leftIcon={<Split className="h-4 w-4" />}
              >
                Continuar al reparto →
              </Button>
            )}
            {step === 3 && (
              <Button
                onClick={() => void handleConfirmImport()}
                isLoading={importMutation.isPending || assignMutation.isPending}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                {selectedCollectorIds.length > 0
                  ? `Guardar y repartir entre ${selectedCollectorIds.length} agente(s)`
                  : 'Guardar sin asignar todavía'}
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
