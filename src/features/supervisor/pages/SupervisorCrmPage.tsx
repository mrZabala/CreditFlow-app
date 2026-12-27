import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Filter,
  Layers,
  ShieldCheck,
  Shuffle,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/axios';
import { useAuth } from '@/features/auth/AuthContext';
import { hasPermission, SecurityPolicies } from '@/config/permissions';
import { PORTFOLIO_ACCOUNT_STATUS_LABELS, PortfolioAccountStatus, PortfolioCollectionType } from '@/types/enums';
import { formatCurrency, formatDate } from '@/utils/formatters';

interface ValidationResult {
  fileName: string;
  fileSizeBytes: number;
  fileHashSha256: string;
  totalRows: number;
  validNewCount: number;
  validUpdateCount: number;
  duplicateInFileCount: number;
  invalidCount: number;
  mathCheckPassed: boolean;
  totalCapital: number;
  totalLateFee: number;
  totalDebtAmount: number;
  dpdBuckets: { bucket: string; count: number; amount: number }[];
  errors: { rowNumber: number; documentNumber: string; accountNumber: string; debtorName: string; reason: string }[];
}

interface SupervisorAccountsResponse {
  kpis: {
    totalAccounts: number;
    totalBalance: number;
    totalRecovered: number;
    assignedCount: number;
    unassignedCount: number;
    coveragePct: number;
    contactabilityPct: number;
    activePromisesAmount: number;
  };
  collectors: { id: number; fullName: string; username: string }[];
  items: {
    id: number;
    clientId?: number | null;
    portfolioBatchId: number;
    batchName: string;
    externalAccountNumber: string;
    documentNumber: string;
    debtorName: string;
    phone?: string | null;
    totalDebt: number;
    paidAmount: number;
    remainingBalance: number;
    daysPastDue: number;
    dpdBucket: string;
    status: PortfolioAccountStatus;
    assignedCollectorId?: number | null;
    assignedCollectorName?: string | null;
    lastActionDate?: string | null;
    nextPromiseDate?: string | null;
    nextPromiseAmount?: number | null;
  }[];
  pageNumber: number;
  pageSize: number;
  totalCount: number;
}

export function SupervisorCrmPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canManage = hasPermission(user, SecurityPolicies.CanManagePortfolios);

  const [tab, setTab] = useState<'validate' | 'manage' | 'assign'>(canManage ? 'validate' : 'manage');

  // Tab 1: 2-phase validation & upload
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [batchName, setBatchName] = useState('');
  const [sourceEntity, setSourceEntity] = useState('');
  const [currency, setCurrency] = useState('DOP');

  const validateMutation = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiClient.post<ValidationResult>('/supervisor/portfolios/validate-upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    },
    onSuccess: (data) => {
      setValidation(data);
      if (!batchName) setBatchName(data.fileName.replace(/\.(xlsx|xls|csv)$/i, ''));
      toast.success(`Validación completada: ${data.totalRows} filas analizadas.`);
    },
    onError: (err: any) => toast.error(err?.message || 'Error al validar el archivo.'),
  });

  const confirmImportMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile) throw new Error('Selecciona un archivo.');
      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('name', batchName.trim() || selectedFile.name);
      fd.append('sourceEntity', sourceEntity.trim() || 'Entidad Bancaria');
      fd.append('currency', currency);
      fd.append('collectionType', String(PortfolioCollectionType.CompulsiveCollection));
      const res = await apiClient.post('/portfolios/import', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    },
    onSuccess: () => {
      toast.success('¡Lote de cartera confirmado y cargado exitosamente!');
      setSelectedFile(null);
      setValidation(null);
      setBatchName('');
      qc.invalidateQueries({ queryKey: ['supervisor-accounts'] });
      qc.invalidateQueries({ queryKey: ['portfolios-list-simple'] });
      setTab('manage');
    },
    onError: (err: any) => toast.error(err?.message || 'No se pudo confirmar la carga.'),
  });

  const downloadErrorsCsv = () => {
    if (!validation || validation.errors.length === 0) return;
    const header = 'Fila,Documento,Cuenta,Deudor,MotivoError';
    const rows = validation.errors.map(
      (e) =>
        `${e.rowNumber},"${(e.documentNumber || '').replace(/"/g, '""')}","${(e.accountNumber || '').replace(/"/g, '""')}","${(e.debtorName || '').replace(/"/g, '""')}","${(e.reason || '').replace(/"/g, '""')}"`
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `errores_validacion_${validation.fileName}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Batches dropdown
  const batchesQuery = useQuery({
    queryKey: ['portfolios-list-simple'],
    queryFn: async () => {
      const res = await apiClient.get<{ items: { id: number; name: string; batchCode: string }[] }>('/portfolios/paged', {
        params: { pageNumber: 1, pageSize: 50 },
      });
      return res.data.items || [];
    },
  });

  // Tab 2: Portfolio management filters & bulk actions
  const [batchId, setBatchId] = useState('');
  const [dpdBucket, setDpdBucket] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [collectorFilter, setCollectorFilter] = useState('');
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [staleDays, setStaleDays] = useState('');
  const [search, setSearch] = useState('');
  const [pageNumber, setPageNumber] = useState(1);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkCollectorId, setBulkCollectorId] = useState('');
  const [bulkReason, setBulkReason] = useState('');

  const accountsQuery = useQuery<SupervisorAccountsResponse>({
    queryKey: ['supervisor-accounts', batchId, dpdBucket, statusFilter, collectorFilter, unassignedOnly, staleDays, search, pageNumber],
    queryFn: async () => {
      const res = await apiClient.get<SupervisorAccountsResponse>('/supervisor/portfolios/accounts', {
        params: {
          batchId: batchId || undefined,
          dpdBucket: dpdBucket || undefined,
          status: statusFilter || undefined,
          collectorId: collectorFilter || undefined,
          unassignedOnly: unassignedOnly || undefined,
          staleDays: staleDays || undefined,
          search: search.trim() || undefined,
          pageNumber,
          pageSize: 20,
        },
      });
      return res.data;
    },
  });

  const takeMutation = useMutation({
    mutationFn: async (accountId: number) => {
      const res = await apiClient.post(`/supervisor/portfolios/accounts/${accountId}/take`);
      return res.data;
    },
    onSuccess: (res: any) => {
      toast.success(`Caso ${res.externalAccountNumber || ''} autoasignado a ti.`);
      qc.invalidateQueries({ queryKey: ['supervisor-accounts'] });
    },
    onError: (err: any) => toast.error(err?.message || 'No se pudo autoasignar el caso.'),
  });

  const bulkMutation = useMutation({
    mutationFn: async (payload: { actionType: string; collectorId?: number; newStatus?: number }) => {
      const res = await apiClient.post('/supervisor/portfolios/bulk-action', {
        accountIds: selectedIds,
        actionType: payload.actionType,
        collectorId: payload.collectorId,
        newStatus: payload.newStatus,
        reason: bulkReason.trim() || undefined,
      });
      return res.data;
    },
    onSuccess: (res: any) => {
      toast.success(`Acción masiva aplicada a ${res.affectedCount} cuenta(s).`);
      setSelectedIds([]);
      setBulkReason('');
      qc.invalidateQueries({ queryKey: ['supervisor-accounts'] });
    },
    onError: (err: any) => toast.error(err?.message || 'Error en acción masiva.'),
  });

  // Tab 3: Assign by DPD bucket
  const [assignBatchId, setAssignBatchId] = useState('');
  const [assignBucket, setAssignBucket] = useState('0-30');
  const [assignStrategy, setAssignStrategy] = useState('BalancedByAmount');
  const [assignCollectorIds, setAssignCollectorIds] = useState<number[]>([]);
  const [assignResult, setAssignResult] = useState<any>(null);

  const assignBucketMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post(`/supervisor/portfolios/${assignBatchId}/assign-by-bucket`, {
        dpdBucket: assignBucket,
        collectorIds: assignCollectorIds,
        strategy: assignStrategy,
        onlyUnassigned: true,
      });
      return res.data;
    },
    onSuccess: (res) => {
      setAssignResult(res);
      toast.success(`Se asignaron ${res.assignedCount} cuenta(s) en tramo ${assignBucket}.`);
      qc.invalidateQueries({ queryKey: ['supervisor-accounts'] });
    },
    onError: (err: any) => toast.error(err?.message || 'Error al asignar por tramo.'),
  });

  const kpis = accountsQuery.data?.kpis;
  const collectors = accountsQuery.data?.collectors || [];
  const items = accountsQuery.data?.items || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-[#2583EB]" /> Centro Operativo de Supervisión
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Carga y validación con cuadre exacto de cartera, gestión operativa por tramo DPD y asignación inteligente de casos.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {canManage && (
          <button
            type="button"
            onClick={() => setTab('validate')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer ${
              tab === 'validate' ? 'bg-[#2583EB] text-white' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" /> 1. Carga y Validación (Conteo)
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab('manage')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer ${
            tab === 'manage' ? 'bg-[#2583EB] text-white' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
          }`}
        >
          <Layers className="h-4 w-4" /> 2. Gestión de Cartera
        </button>
        {canManage && (
          <button
            type="button"
            onClick={() => setTab('assign')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer ${
              tab === 'assign' ? 'bg-[#2583EB] text-white' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Shuffle className="h-4 w-4" /> 3. Asignación por Tramo DPD
          </button>
        )}
      </div>

      {/* TAB 1: VALIDATE & IMPORT */}
      {tab === 'validate' && canManage && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Paso 1: Subir Archivo de Cartera para Validación y Cuadre (Dry-Run)
            </h2>
            <p className="text-xs text-slate-500">
              Sube el archivo Excel (<code>.xlsx</code>) o <code>.csv</code>. El sistema verificará cédulas, cuentas, saldos, duplicados y buckets de mora <strong>antes</strong> de guardar en la base de datos.
            </p>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-8 hover:border-[#2583EB]">
              <Upload className="h-8 w-8 text-[#2583EB] mb-2" />
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                {selectedFile ? selectedFile.name : 'Seleccionar archivo .xlsx o .csv'}
              </span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setSelectedFile(f);
                  if (f) validateMutation.mutate(f);
                }}
              />
            </label>
          </div>

          {validation && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" /> Acta de Validación y Conteo Exacto
                  </h3>
                  <p className="text-xs text-slate-400 font-mono">
                    SHA-256: {validation.fileHashSha256.slice(0, 24)}... · Cuadre matemático:{' '}
                    <strong className={validation.mathCheckPassed ? 'text-emerald-500' : 'text-rose-500'}>
                      {validation.mathCheckPassed ? 'CUADRADO ✓' : 'DESCUADRADO'}
                    </strong>
                  </p>
                </div>
                {validation.errors.length > 0 && (
                  <button
                    type="button"
                    onClick={downloadErrorsCsv}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" /> Descargar CSV de Errores ({validation.errors.length})
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
                  <p className="text-[11px] text-slate-500">Total Filas</p>
                  <p className="text-xl font-extrabold text-slate-900 dark:text-white">{validation.totalRows}</p>
                </div>
                <div className="rounded-xl bg-emerald-500/10 p-3">
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400">Válidas Nuevas</p>
                  <p className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">{validation.validNewCount}</p>
                </div>
                <div className="rounded-xl bg-sky-500/10 p-3">
                  <p className="text-[11px] text-sky-600 dark:text-sky-400">Actualizaciones</p>
                  <p className="text-xl font-extrabold text-sky-600 dark:text-sky-400">{validation.validUpdateCount}</p>
                </div>
                <div className="rounded-xl bg-amber-500/10 p-3">
                  <p className="text-[11px] text-amber-600 dark:text-amber-400">Duplicadas</p>
                  <p className="text-xl font-extrabold text-amber-600 dark:text-amber-400">{validation.duplicateInFileCount}</p>
                </div>
                <div className="rounded-xl bg-rose-500/10 p-3">
                  <p className="text-[11px] text-rose-600 dark:text-rose-400">Rechazadas</p>
                  <p className="text-xl font-extrabold text-rose-600 dark:text-rose-400">{validation.invalidCount}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-xs">
                  <p className="font-bold text-slate-900 dark:text-white">Distribución por Tramo de Mora (DPD)</p>
                  {validation.dpdBuckets.map((b) => (
                    <div key={b.bucket} className="flex justify-between border-b border-slate-100 dark:border-slate-800 py-1.5">
                      <span>Tramo {b.bucket} días</span>
                      <span className="font-semibold">
                        {b.count} cuentas · {formatCurrency(b.amount, currency)}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between pt-2 font-bold text-sm text-emerald-600 dark:text-emerald-400">
                    <span>Total Deuda Válida a Cargar</span>
                    <span>{formatCurrency(validation.totalDebtAmount, currency)}</span>
                  </div>
                </div>

                {/* Confirm Materialization */}
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3 text-xs">
                  <p className="font-bold text-slate-900 dark:text-white">Paso 2: Aprobar Conteo y Confirmar Carga</p>
                  <input
                    type="text"
                    value={batchName}
                    onChange={(e) => setBatchName(e.target.value)}
                    placeholder="Nombre del Lote (ej. Cartera BPD Diciembre)"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={sourceEntity}
                      onChange={(e) => setSourceEntity(e.target.value)}
                      placeholder="Entidad / Banco origen"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                    />
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                    >
                      <option value="DOP">DOP</option>
                      <option value="USD">USD</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={confirmImportMutation.isPending || (validation.validNewCount + validation.validUpdateCount) === 0}
                    onClick={() => confirmImportMutation.mutate()}
                    className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
                  >
                    {confirmImportMutation.isPending ? 'Materializando lote...' : 'Confirmar y Cargar Lote a Producción'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PORTFOLIO MANAGEMENT */}
      {tab === 'manage' && (
        <div className="space-y-4">
          {kpis && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
                <p className="text-[11px] text-slate-500">Cuentas Filtradas</p>
                <p className="text-xl font-extrabold text-slate-900 dark:text-white">{kpis.totalAccounts}</p>
                <p className="text-[11px] text-amber-500">{kpis.unassignedCount} sin asignar</p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
                <p className="text-[11px] text-slate-500">Saldo Pendiente</p>
                <p className="text-lg font-extrabold text-slate-900 dark:text-white">{formatCurrency(kpis.totalBalance)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
                <p className="text-[11px] text-slate-500">Recuperado</p>
                <p className="text-lg font-extrabold text-emerald-500">{formatCurrency(kpis.totalRecovered)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
                <p className="text-[11px] text-slate-500">Cobertura</p>
                <p className="text-xl font-extrabold text-[#2583EB]">{kpis.coveragePct}%</p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
                <p className="text-[11px] text-slate-500">Contactabilidad</p>
                <p className="text-xl font-extrabold text-purple-500">{kpis.contactabilityPct}%</p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
                <p className="text-[11px] text-slate-500">Promesas Activas</p>
                <p className="text-lg font-extrabold text-sky-500">{formatCurrency(kpis.activePromisesAmount)}</p>
              </div>
            </div>
          )}

          {/* Filters */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 gap-2.5 sm:grid-cols-6 text-xs">
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPageNumber(1); }}
              placeholder="Buscar cédula, cuenta o nombre..."
              className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
            />
            <select
              value={batchId}
              onChange={(e) => { setBatchId(e.target.value); setPageNumber(1); }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
            >
              <option value="">Todos los lotes</option>
              {(batchesQuery.data || []).map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <select
              value={dpdBucket}
              onChange={(e) => { setDpdBucket(e.target.value); setPageNumber(1); }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
            >
              <option value="">Todos los tramos DPD</option>
              <option value="0-30">0-30 días</option>
              <option value="31-60">31-60 días</option>
              <option value="61-90">61-90 días</option>
              <option value="91-120">91-120 días</option>
              <option value=">120">&gt;120 días</option>
            </select>
            <select
              value={collectorFilter}
              onChange={(e) => { setCollectorFilter(e.target.value); setUnassignedOnly(false); setPageNumber(1); }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
            >
              <option value="">Todos los agentes</option>
              {collectors.map((c) => (
                <option key={c.id} value={c.id}>{c.fullName}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPageNumber(1); }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
            >
              <option value="">Todos los estados</option>
              {Object.entries(PORTFOLIO_ACCOUNT_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={unassignedOnly}
                  onChange={(e) => { setUnassignedOnly(e.target.checked); if (e.target.checked) setCollectorFilter(''); setPageNumber(1); }}
                />
                Sin asignar
              </label>
              <input
                type="number"
                min={0}
                value={staleDays}
                onChange={(e) => { setStaleDays(e.target.value); setPageNumber(1); }}
                placeholder="Sin gest. (días)"
                className="w-24 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Bulk Action Bar */}
          {canManage && selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#2583EB]/40 bg-[#2583EB]/10 p-3 text-xs">
              <span className="font-bold text-[#2583EB]">{selectedIds.length} cuenta(s) seleccionada(s)</span>
              <select
                value={bulkCollectorId}
                onChange={(e) => setBulkCollectorId(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-white"
              >
                <option value="">Agente destino...</option>
                {collectors.map((c) => (
                  <option key={c.id} value={c.id}>{c.fullName}</option>
                ))}
              </select>
              <input
                value={bulkReason}
                onChange={(e) => setBulkReason(e.target.value)}
                placeholder="Motivo (auditoría)"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-white"
              />
              <button
                type="button"
                disabled={!user?.id || bulkMutation.isPending}
                onClick={() => user?.id && bulkMutation.mutate({ actionType: 'Reassign', collectorId: user.id })}
                className="rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white cursor-pointer disabled:opacity-50"
              >
                Tomar seleccionados
              </button>
              <button
                type="button"
                disabled={!bulkCollectorId || bulkMutation.isPending}
                onClick={() => bulkMutation.mutate({ actionType: 'Reassign', collectorId: Number(bulkCollectorId) })}
                className="rounded-lg bg-[#2583EB] px-3 py-1.5 font-bold text-white cursor-pointer disabled:opacity-50"
              >
                Reasignar
              </button>
              <button
                type="button"
                disabled={bulkMutation.isPending}
                onClick={() => bulkMutation.mutate({ actionType: 'EscalateLegal' })}
                className="rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white cursor-pointer"
              >
                Escalar a Legal
              </button>
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-left text-slate-500">
                <tr>
                  {canManage && <th className="px-3 py-3 w-8">✓</th>}
                  <th className="px-3 py-3">Deudor / Cédula</th>
                  <th className="px-3 py-3">Cuenta / Lote</th>
                  <th className="px-3 py-3 text-right">Saldo Pend.</th>
                  <th className="px-3 py-3 text-right">DPD</th>
                  <th className="px-3 py-3">Estado</th>
                  <th className="px-3 py-3">Agente</th>
                  <th className="px-3 py-3">Últ. Gestión</th>
                  <th className="px-3 py-3 text-right">Caso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((a) => {
                  const checked = selectedIds.includes(a.id);
                  return (
                    <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      {canManage && (
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedIds((prev) => (checked ? prev.filter((id) => id !== a.id) : [...prev, a.id]))
                            }
                          />
                        </td>
                      )}
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-900 dark:text-white">{a.debtorName}</p>
                        <p className="text-slate-400">{a.documentNumber}</p>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-mono">{a.externalAccountNumber}</p>
                        <p className="text-slate-400">{a.batchName}</p>
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold tabular-nums">{formatCurrency(a.remainingBalance)}</td>
                      <td className="px-3 py-2.5 text-right">
                        <span className={`rounded-full px-2 py-0.5 font-semibold ${a.daysPastDue > 120 ? 'bg-rose-500/15 text-rose-500' : 'bg-slate-100 dark:bg-slate-800'}`}>
                          {a.daysPastDue}d ({a.dpdBucket})
                        </span>
                      </td>
                      <td className="px-3 py-2.5">{PORTFOLIO_ACCOUNT_STATUS_LABELS[a.status] ?? a.status}</td>
                      <td className="px-3 py-2.5">{a.assignedCollectorName || <span className="text-amber-500">Sin asignar</span>}</td>
                      <td className="px-3 py-2.5 text-slate-400">{a.lastActionDate ? formatDate(a.lastActionDate) : 'Nunca'}</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canManage && a.assignedCollectorId !== user?.id && (
                            <button
                              type="button"
                              disabled={takeMutation.isPending}
                              onClick={() => takeMutation.mutate(a.id)}
                              className="inline-flex items-center rounded-lg bg-slate-200 dark:bg-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-800 dark:text-slate-100 hover:bg-emerald-700 hover:text-white transition cursor-pointer"
                            >
                              Tomar
                            </button>
                          )}
                          {a.clientId ? (
                            <Link
                              to={`/clients/${a.clientId}`}
                              className="inline-flex items-center rounded-lg bg-[#1D4ED8] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1E40AF] transition"
                            >
                              Gestionar →
                            </Link>
                          ) : (
                            <Link
                              to="/collections"
                              className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300"
                            >
                              Ver
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ASSIGN BY DPD BUCKET */}
      {tab === 'assign' && canManage && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Filter className="h-4 w-4 text-[#2583EB]" /> Asignación Segmentada por Tramo de Mora (DPD)
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Lote de Cartera</label>
              <select
                value={assignBatchId}
                onChange={(e) => setAssignBatchId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
              >
                <option value="">Seleccionar lote...</option>
                {(batchesQuery.data || []).map((b) => (
                  <option key={b.id} value={b.id}>{b.name} ({b.batchCode})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Tramo de Mora (DPD)</label>
              <select
                value={assignBucket}
                onChange={(e) => setAssignBucket(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
              >
                <option value="0-30">0-30 días (Preventivo)</option>
                <option value="31-60">31-60 días</option>
                <option value="61-90">61-90 días</option>
                <option value="91-120">91-120 días</option>
                <option value=">120">&gt;120 días (Mora Crítica)</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Estrategia</label>
              <select
                value={assignStrategy}
                onChange={(e) => setAssignStrategy(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
              >
                <option value="BalancedByAmount">Balanceado por Monto Adeudado</option>
                <option value="EqualCount">Partes Iguales (Cantidad de Cuentas)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-500">Agentes Activos a Recibir Casos:</p>
            <div className="flex flex-wrap gap-2">
              {collectors.map((c) => {
                const active = assignCollectorIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setAssignCollectorIds((prev) => (active ? prev.filter((id) => id !== c.id) : [...prev, c.id]))
                    }
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
                      active
                        ? 'border-[#2583EB] bg-[#2583EB] text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {c.fullName}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={!assignBatchId || assignCollectorIds.length === 0 || assignBucketMutation.isPending}
            onClick={() => assignBucketMutation.mutate()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
          >
            <Shuffle className="h-4 w-4" /> Ejecutar Asignación por Tramo
          </button>

          {assignResult && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs space-y-2">
              <p className="font-bold text-emerald-600 dark:text-emerald-400">
                Total asignadas: {assignResult.assignedCount} cuenta(s) ({assignResult.dpdBucket})
              </p>
              {(assignResult.breakdown || []).map((b: any) => (
                <div key={b.collectorId} className="flex justify-between">
                  <span>{b.collectorName}</span>
                  <span className="font-semibold">
                    {b.assignedAccounts} cuentas · {formatCurrency(b.assignedAmount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {!canManage && tab === 'validate' && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-600 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4" /> Tu rol tiene acceso de solo lectura a la gestión de carteras.
        </div>
      )}
    </div>
  );
}
