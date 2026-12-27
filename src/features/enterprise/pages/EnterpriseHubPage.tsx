import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  PhoneCall,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { enterpriseApi, type BatchReconciliationResultDto, type QaActionCandidateDto } from '@/features/enterprise/api';
import { useBanks } from '@/features/bpo/hooks';
import { useAuth } from '@/features/auth/AuthContext';
import { SecurityPolicies, hasPermission } from '@/config/permissions';
import { COLLECTION_CHANNEL_LABELS } from '@/types/enums';
import { formatCurrency, formatDateTime } from '@/utils/formatters';

type HubTab = 'reconcile' | 'qa' | 'commissions' | 'telephony';

export function EnterpriseHubPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const canManageCommissionRules = hasPermission(user?.role, SecurityPolicies.AdminOnly);
  const [tab, setTab] = useState<HubTab>('reconcile');
  const { data: banks = [] } = useBanks();

  // Reconcile & Export
  const [exportBankId, setExportBankId] = useState<string>('');
  const [recResult, setRecResult] = useState<BatchReconciliationResultDto | null>(null);
  const reconcileMutation = useMutation({
    mutationFn: (file: File) => enterpriseApi.reconcileBankFile(file),
    onSuccess: (res) => {
      setRecResult(res);
      toast.success(`Conciliación completada: ${res.reconciledExistingCount + res.createdReconciledCount} pagos conciliados.`);
      qc.invalidateQueries({ queryKey: ['bpo'] });
    },
    onError: (err: Error) => toast.error(err.message || 'Error al procesar archivo bancario.'),
  });

  // QA
  const { data: qaCandidates = [] } = useQuery({
    queryKey: ['enterprise', 'qa-candidates'],
    queryFn: enterpriseApi.getQaCandidates,
    enabled: tab === 'qa',
  });
  const { data: qaEvaluations = [] } = useQuery({
    queryKey: ['enterprise', 'qa-evals'],
    queryFn: enterpriseApi.getQaEvaluations,
    enabled: tab === 'qa',
  });
  const [selectedAction, setSelectedAction] = useState<QaActionCandidateDto | null>(null);
  const [greeting, setGreeting] = useState(25);
  const [verification, setVerification] = useState(25);
  const [objection, setObjection] = useState(20);
  const [disposition, setDisposition] = useState(25);
  const [feedback, setFeedback] = useState('');

  const createQaMutation = useMutation({
    mutationFn: () =>
      enterpriseApi.createQaEvaluation({
        portfolioAccountActionId: selectedAction!.actionId,
        greetingScore: greeting,
        verificationScore: verification,
        objectionHandlingScore: objection,
        dispositionAccuracyScore: disposition,
        feedback,
      }),
    onSuccess: () => {
      toast.success('Evaluación QA registrada.');
      setSelectedAction(null);
      setFeedback('');
      qc.invalidateQueries({ queryKey: ['enterprise', 'qa-candidates'] });
      qc.invalidateQueries({ queryKey: ['enterprise', 'qa-evals'] });
    },
    onError: (err: Error) => toast.error(err.message || 'Error al guardar QA.'),
  });

  // Commissions
  const now = new Date();
  const defaultFrom = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const defaultTo = now.toISOString().slice(0, 10);
  const [commFrom, setCommFrom] = useState(defaultFrom);
  const [commTo, setCommTo] = useState(defaultTo);
  const [settlementLabel, setSettlementLabel] = useState('');

  const { data: rules = [] } = useQuery({
    queryKey: ['enterprise', 'comm-rules'],
    queryFn: enterpriseApi.getCommissionRules,
    enabled: tab === 'commissions',
  });
  const { data: payroll = [] } = useQuery({
    queryKey: ['enterprise', 'comm-calc', commFrom, commTo],
    queryFn: () => enterpriseApi.calculateCommissions(commFrom, commTo),
    enabled: tab === 'commissions',
  });
  const { data: settlements = [] } = useQuery({
    queryKey: ['enterprise', 'comm-settlements'],
    queryFn: enterpriseApi.getCommissionSettlements,
    enabled: tab === 'commissions',
  });

  const closePeriodMutation = useMutation({
    mutationFn: () =>
      enterpriseApi.closeCommissionPeriod({
        periodLabel: settlementLabel.trim() || `Corte ${commFrom} a ${commTo}`,
        from: commFrom,
        to: commTo,
      }),
    onSuccess: () => {
      toast.success('Período de comisiones cerrado y registrado.');
      setSettlementLabel('');
      qc.invalidateQueries({ queryKey: ['enterprise', 'comm-settlements'] });
    },
    onError: (err: any) => toast.error(err?.message || 'No se pudo cerrar el período.'),
  });

  const handleExportPayrollCsv = () => {
    if (payroll.length === 0) {
      toast.error('No hay registros para exportar.');
      return;
    }
    const header = 'Agente,RecuperadoConciliado,ComisionCobranza,TarjetasActivadas,BonoTarjetas,TotalPagar,Moneda';
    const rows = payroll.map(
      (p) =>
        `"${p.agentName.replace(/"/g, '""')}",${p.reconciledRecoveryAmount},${p.recoveryCommissionAmount},${p.validatedCardsActivated},${p.cardBonusAmount},${p.totalPayout},${p.currency}`,
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nomina_comisiones_${commFrom}_${commTo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const [ruleName, setRuleName] = useState('');
  const [minDpd, setMinDpd] = useState('0');
  const [maxDpd, setMaxDpd] = useState('30');
  const [pct, setPct] = useState('2.5');
  const [cardBonus, setCardBonus] = useState('750');
  const createRuleMutation = useMutation({
    mutationFn: () =>
      enterpriseApi.createCommissionRule({
        name: ruleName,
        minDaysPastDue: Number(minDpd),
        maxDaysPastDue: Number(maxDpd),
        recoveryCommissionPercentage: Number(pct),
        cardActivationBonus: Number(cardBonus),
        currency: 'DOP',
      }),
    onSuccess: () => {
      toast.success('Regla de comisión agregada.');
      setRuleName('');
      qc.invalidateQueries({ queryKey: ['enterprise', 'comm-rules'] });
      qc.invalidateQueries({ queryKey: ['enterprise', 'comm-calc'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const webhookUrl = `${window.location.origin}/api/enterprise/webhooks/telephony`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Centro Enterprise BPO — Calidad, Comisiones y Banco</h1>
        <p className="text-sm text-slate-400">
          Conciliación bancaria masiva, archivo de retorno al banco, auditoría QA, nómina de comisiones y webhook de telefonía.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { key: 'reconcile' as const, label: 'Conciliación y Retorno Banco', icon: FileSpreadsheet },
          { key: 'qa' as const, label: 'Calidad (QA Auditoría)', icon: ClipboardCheck },
          { key: 'commissions' as const, label: 'Comisiones y Bonos', icon: Award },
          { key: 'telephony' as const, label: 'Telefonía / Webhooks', icon: PhoneCall },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer ${
                tab === item.key ? 'bg-[#2583EB] text-white' : 'bg-white dark:bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'reconcile' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Batch Bank Reconciliation */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Conciliación Automática por Archivo del Banco</h2>
            <p className="text-xs text-slate-400">
              Sube el CSV/XLSX diario de pagos del banco (columnas: <code className="text-sky-400">Cuenta</code>,{' '}
              <code className="text-sky-400">Monto</code>, <code className="text-sky-400">Referencia</code>). Cruza automáticamente con los pagos <strong className="text-amber-400">REPORTADOS</strong> y los pasa a <strong className="text-emerald-400">CONCILIADO</strong>.
            </p>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-8 hover:border-[#2583EB]">
              <Upload className="h-8 w-8 text-[#2583EB] mb-2" />
              <span className="text-sm font-semibold text-slate-900 dark:text-white">Seleccionar CSV o XLSX de Pagos Bancarios</span>
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) reconcileMutation.mutate(f);
                }}
              />
            </label>
            {recResult && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs space-y-1">
                <p className="font-bold text-emerald-300">
                  Conciliado total: {formatCurrency(recResult.totalReconciledAmount)}
                </p>
                <p className="text-slate-200">
                  Filas: {recResult.totalRows} · Reportados conciliados: {recResult.reconciledExistingCount} · Nuevos conciliados: {recResult.createdReconciledCount} · Sin match: {recResult.unmatchedCount}
                </p>
              </div>
            )}
          </div>

          {/* Bank Return Export */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Exportar Archivo de Retorno al Banco (CSV)</h2>
            <p className="text-xs text-slate-400">
              Descarga el reporte estandarizado con cédula, cuenta, saldo conciliado, saldo pendiente, días de mora, estado del caso, última tipificación y promesas vigentes.
            </p>
            <select
              value={exportBankId}
              onChange={(e) => setExportBankId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
            >
              <option value="">Todos los bancos</option>
              {banks.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => enterpriseApi.exportBankReturnCsv(exportBankId ? Number(exportBankId) : undefined)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 cursor-pointer"
            >
              <Download className="h-4 w-4" /> Descargar Archivo de Retorno (.csv)
            </button>
          </div>
        </div>
      )}

      {tab === 'qa' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="xl:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Gestiones Recientes para Auditar (QA)</h2>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950">
                  <tr>
                    <th className="px-3 py-2 text-left">Fecha / Agente</th>
                    <th className="px-3 py-2 text-left">Deudor / Canal</th>
                    <th className="px-3 py-2 text-left">Nota / Grabación</th>
                    <th className="px-3 py-2 text-right">Evaluar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {qaCandidates.map((c) => (
                    <tr key={c.actionId} className="hover:bg-slate-800/40">
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-900 dark:text-white">{c.agentName}</p>
                        <p className="text-slate-400">{formatDateTime(c.actionDate)}</p>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-medium">{c.debtorName}</p>
                        <p className="text-slate-400">{COLLECTION_CHANNEL_LABELS[c.channel]} · {c.callDurationSeconds ? `${c.callDurationSeconds}s` : '—'}</p>
                      </td>
                      <td className="px-3 py-2.5 max-w-xs truncate">
                        <p className="truncate text-slate-300">{c.notes}</p>
                        {c.recordingUrl && (
                          <a href={c.recordingUrl} target="_blank" rel="noreferrer" className="text-[#60A5FA] hover:underline">
                            Escuchar grabación →
                          </a>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {c.alreadyEvaluated ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Evaluada
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedAction(c)}
                            className="rounded-lg bg-[#2583EB] px-3 py-1 font-semibold text-white cursor-pointer"
                          >
                            Auditar
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="xl:col-span-5 space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Scorecard QA {selectedAction ? `— ${selectedAction.agentName} (#${selectedAction.actionId})` : '(selecciona una gestión)'}
              </h3>
              {selectedAction && (
                <>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    {[
                      { label: 'Saludo y Protocolo (0-25)', val: greeting, set: setGreeting },
                      { label: 'Verificación Identidad (0-25)', val: verification, set: setVerification },
                      { label: 'Manejo de Objeciones (0-25)', val: objection, set: setObjection },
                      { label: 'Tipificación Correcta (0-25)', val: disposition, set: setDisposition },
                    ].map((s) => (
                      <div key={s.label}>
                        <label className="block text-slate-400 mb-1">{s.label}</label>
                        <input
                          type="number"
                          min={0}
                          max={25}
                          value={s.val}
                          onChange={(e) => s.set(Number(e.target.value))}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-slate-900 dark:text-white"
                        />
                      </div>
                    ))}
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Puntaje Total: <span className={greeting + verification + objection + disposition >= 80 ? 'text-emerald-400' : 'text-rose-400'}>
                      {greeting + verification + objection + disposition} / 100
                    </span>
                  </p>
                  <textarea
                    rows={2}
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Retroalimentación para el agente..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={createQaMutation.isPending}
                    onClick={() => createQaMutation.mutate()}
                    className="w-full rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Guardar Evaluación QA
                  </button>
                </>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Últimas Evaluaciones ({qaEvaluations.length})</h3>
              {qaEvaluations.slice(0, 8).map((ev) => (
                <div key={ev.id} className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{ev.agentName}</p>
                    <p className="text-slate-400">{ev.feedback || 'Sin comentarios'}</p>
                  </div>
                  <span className={`font-bold ${ev.passed ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {ev.totalScore}/100
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'commissions' && (
        <div className="space-y-6">
          {/* Calculated Payroll */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Cálculo de Comisiones por Rango (Pagos Conciliados + Tarjetas Activadas)
                </h2>
                <p className="text-xs text-slate-400">
                  Filtra el período, exporta la nómina a CSV o cierra el corte para bloquear el histórico.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={commFrom}
                  onChange={(e) => setCommFrom(e.target.value)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                />
                <span className="text-xs text-slate-400">a</span>
                <input
                  type="date"
                  value={commTo}
                  onChange={(e) => setCommTo(e.target.value)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleExportPayrollCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> Exportar CSV
                </button>
                {canManageCommissionRules && (
                  <>
                    <input
                      type="text"
                      value={settlementLabel}
                      onChange={(e) => setSettlementLabel(e.target.value)}
                      placeholder="Etiqueta corte (opcional)"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      disabled={closePeriodMutation.isPending}
                      onClick={() => closePeriodMutation.mutate()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#2583EB] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1d6fd1] cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Cerrar Período
                    </button>
                  </>
                )}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950">
                  <tr>
                    <th className="px-4 py-2.5 text-left">Agente</th>
                    <th className="px-4 py-2.5 text-right">Recuperado Conciliado</th>
                    <th className="px-4 py-2.5 text-right">Comisión Cobranza</th>
                    <th className="px-4 py-2.5 text-right">Tarjetas Activadas</th>
                    <th className="px-4 py-2.5 text-right">Bono Tarjetas</th>
                    <th className="px-4 py-2.5 text-right">Total a Pagar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {payroll.map((p) => (
                    <tr key={p.agentId}>
                      <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">{p.agentName}</td>
                      <td className="px-4 py-2.5 text-right">{formatCurrency(p.reconciledRecoveryAmount, p.currency)}</td>
                      <td className="px-4 py-2.5 text-right text-sky-400">{formatCurrency(p.recoveryCommissionAmount, p.currency)}</td>
                      <td className="px-4 py-2.5 text-right">{p.validatedCardsActivated}</td>
                      <td className="px-4 py-2.5 text-right text-purple-400">{formatCurrency(p.cardBonusAmount, p.currency)}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-emerald-400">{formatCurrency(p.totalPayout, p.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Closed Settlements History */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Histórico de Cortes Cerrados ({settlements.length})
            </h3>
            {settlements.length === 0 ? (
              <p className="text-xs text-slate-400">Aún no se han cerrado períodos de comisiones.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950">
                    <tr>
                      <th className="px-3 py-2 text-left">Período</th>
                      <th className="px-3 py-2 text-left">Rango</th>
                      <th className="px-3 py-2 text-right">Agentes</th>
                      <th className="px-3 py-2 text-right">Recuperado</th>
                      <th className="px-3 py-2 text-right">Total Comisiones</th>
                      <th className="px-3 py-2 text-left">Estado</th>
                      <th className="px-3 py-2 text-left">Cerrado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {settlements.map((s) => (
                      <tr key={s.id}>
                        <td className="px-3 py-2 font-semibold text-slate-900 dark:text-white">{s.periodLabel}</td>
                        <td className="px-3 py-2 text-slate-400">
                          {s.periodStart.slice(0, 10)} → {s.periodEnd.slice(0, 10)}
                        </td>
                        <td className="px-3 py-2 text-right">{s.agentsCount}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(s.totalRecoveryAmount, s.currency)}</td>
                        <td className="px-3 py-2 text-right font-bold text-emerald-400">
                          {formatCurrency(s.totalCommissionPayout, s.currency)}
                        </td>
                        <td className="px-3 py-2">
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
                            {s.status}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-slate-400">{formatDateTime(s.closedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Rules */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Reglas de Comisión por Tramo de Mora</h3>
            {canManageCommissionRules && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
                <input value={ruleName} onChange={(e) => setRuleName(e.target.value)} placeholder="Nombre regla" className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white" />
                <input type="number" value={minDpd} onChange={(e) => setMinDpd(e.target.value)} placeholder="Min DPD" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white" />
                <input type="number" value={maxDpd} onChange={(e) => setMaxDpd(e.target.value)} placeholder="Max DPD" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white" />
                <input type="number" step="0.1" value={pct} onChange={(e) => setPct(e.target.value)} placeholder="% Recup." className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white" />
                <input type="number" value={cardBonus} onChange={(e) => setCardBonus(e.target.value)} placeholder="Bono TC" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white" />
                <button type="button" disabled={!ruleName || createRuleMutation.isPending} onClick={() => createRuleMutation.mutate()} className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#2583EB] px-3 py-2 text-xs font-bold text-white cursor-pointer">
                  <Plus className="h-3.5 w-3.5" /> Agregar
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
              {rules.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{r.name}</p>
                    <p className="text-slate-400">
                      {r.minDaysPastDue}-{r.maxDaysPastDue} días · <strong className="text-emerald-400">{r.recoveryCommissionPercentage}%</strong> · Bono TC: {formatCurrency(r.cardActivationBonus, r.currency)}
                    </p>
                  </div>
                  {canManageCommissionRules && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await enterpriseApi.deleteCommissionRule(r.id);
                          qc.invalidateQueries({ queryKey: ['enterprise', 'comm-rules'] });
                          toast.success('Regla eliminada.');
                        } catch (err: any) {
                          toast.error(err?.message || 'No se pudo eliminar la regla.');
                        }
                      }}
                      className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'telephony' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Integración de Telefonía (Asterisk / FreePBX / Twilio / Issabel)</h2>
          <p className="text-xs text-slate-400">
            Configura tu central telefónica para enviar un <code className="text-sky-400">POST</code> al finalizar cada llamada. CreditFlow adjuntará automáticamente la duración y el reproductor de grabación a la gestión correspondiente en la Ficha 360° y en QA.
          </p>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 font-mono text-xs text-emerald-400">
            POST {webhookUrl}
          </div>
          <pre className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-xs text-slate-300">
{`{
  "externalAccountNumber": "CTA-BPD-900101",
  "phoneUsed": "809-555-0101",
  "durationSeconds": 184,
  "recordingUrl": "https://pbx.tuempresa.com/recordings/call-99812.mp3",
  "externalCallId": "AST-1735200912.44"
}`}
          </pre>
        </div>
      )}
    </div>
  );
}
