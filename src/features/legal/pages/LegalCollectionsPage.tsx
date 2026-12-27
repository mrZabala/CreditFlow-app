import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Gavel, Play, Plus, Scale, Trash2, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/axios';
import { formatCurrency, formatDate } from '@/utils/formatters';

type LegalTab = 'cases' | 'candidates' | 'automation';

const STAGES = ['Notice', 'Demand', 'Litigation', 'Seizure', 'Settlement', 'Closed'];

export function LegalCollectionsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<LegalTab>('cases');

  const { data: cases = [] } = useQuery<any[]>({
    queryKey: ['legal', 'cases'],
    queryFn: () => apiClient.get('/legal/cases').then((r) => r.data),
    enabled: tab === 'cases',
  });

  const { data: candidates = [] } = useQuery<any[]>({
    queryKey: ['legal', 'candidates'],
    queryFn: () => apiClient.get('/legal/candidates?minDaysPastDue=120').then((r) => r.data),
    enabled: tab === 'candidates',
  });

  const { data: rules = [] } = useQuery<any[]>({
    queryKey: ['automation', 'rules'],
    queryFn: () => apiClient.get('/automation/rules').then((r) => r.data),
    enabled: tab === 'automation',
  });

  const [lawyerInput, setLawyerInput] = useState('Lic. Carlos Ramírez');
  const [courtInput, setCourtInput] = useState('Tribunal Civil DN');
  const escalateMutation = useMutation({
    mutationFn: (acc: any) =>
      apiClient.post('/legal/cases', {
        portfolioAccountId: acc.id,
        assignedLawyer: lawyerInput.trim() || 'Abogado Interno',
        courtName: courtInput.trim(),
        stage: 'Notice',
        claimedAmount: acc.remainingBalance,
        legalFees: 0,
      }),
    onSuccess: () => {
      toast.success('Cuenta escalada a cobranza judicial.');
      qc.invalidateQueries({ queryKey: ['legal'] });
      setTab('cases');
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Error al escalar caso.'),
  });

  const stageMutation = useMutation({
    mutationFn: ({ id, stage }: { id: number; stage: string }) =>
      apiClient.patch(`/legal/cases/${id}/stage`, { stage }),
    onSuccess: () => {
      toast.success('Etapa legal actualizada.');
      qc.invalidateQueries({ queryKey: ['legal', 'cases'] });
    },
  });

  // Automation rule form
  const [ruleName, setRuleName] = useState('');
  const [staleDays, setStaleDays] = useState('7');
  const [brokenPromises, setBrokenPromises] = useState('2');
  const [actionType, setActionType] = useState('ReassignCollector');

  const createRuleMutation = useMutation({
    mutationFn: () =>
      apiClient.post('/automation/rules', {
        name: ruleName.trim(),
        staleDaysThreshold: Number(staleDays) || 7,
        brokenPromisesThreshold: Number(brokenPromises) || 2,
        actionType,
        isEnabled: true,
      }),
    onSuccess: () => {
      toast.success('Regla automática creada.');
      qc.invalidateQueries({ queryKey: ['automation', 'rules'] });
      setRuleName('');
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Error al crear regla.'),
  });

  const runRulesMutation = useMutation({
    mutationFn: () => apiClient.post('/automation/rules/run-now').then((r) => r.data),
    onSuccess: (res: any) => {
      toast.success(`Reglas ejecutadas: ${res.affectedAccounts ?? 0} cuenta(s) reasignadas/escaladas.`);
      qc.invalidateQueries({ queryKey: ['legal'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Error ejecutando reglas.'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Cobranza Legal y Reglas Automáticas</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Seguimiento judicial para mora &gt; 120 días y motor de reasignación / escalamiento automático.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { key: 'cases' as const, label: 'Expedientes Judiciales', icon: Gavel },
          { key: 'candidates' as const, label: 'Candidatos (>120 DPD)', icon: Scale },
          { key: 'automation' as const, label: 'Reglas Automáticas', icon: Zap },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                tab === t.key
                  ? 'bg-[#2583EB] text-white'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'cases' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3 text-left">Expediente</th>
                <th className="px-4 py-3 text-left">Deudor / Cuenta</th>
                <th className="px-4 py-3 text-left">Abogado / Tribunal</th>
                <th className="px-4 py-3 text-right">Monto Reclamado</th>
                <th className="px-4 py-3 text-left">Etapa Procesal</th>
                <th className="px-4 py-3 text-left">Apertura</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {cases.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white">{c.caseNumber}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900 dark:text-white">{c.debtorName}</div>
                    <div className="text-slate-400">{c.accountNumber} · {c.daysPastDue} DPD</div>
                  </td>
                  <td className="px-4 py-3">
                    <div>{c.assignedLawyer}</div>
                    <div className="text-slate-400">{c.courtName || 'Sin tribunal'}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-500">
                    {formatCurrency(c.claimedAmount)}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={c.stage}
                      onChange={(e) => stageMutation.mutate({ id: c.id, stage: e.target.value })}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      {STAGES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-slate-400">{formatDate(c.openedAt)}</td>
                </tr>
              ))}
              {cases.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No hay expedientes judiciales abiertos todavía.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'candidates' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2">
            <input value={lawyerInput} onChange={(e) => setLawyerInput(e.target.value)} placeholder="Abogado por defecto" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <input value={courtInput} onChange={(e) => setCourtInput(e.target.value)} placeholder="Tribunal / Jurisdicción" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </div>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3 text-left">Deudor</th>
                  <th className="px-4 py-3 text-left">Cuenta / Banco</th>
                  <th className="px-4 py-3 text-right">Días Mora</th>
                  <th className="px-4 py-3 text-right">Saldo Pendiente</th>
                  <th className="px-4 py-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {candidates.map((acc) => (
                  <tr key={acc.id}>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{acc.debtorName}</td>
                    <td className="px-4 py-3 text-slate-400">{acc.externalAccountNumber} · {acc.bankName}</td>
                    <td className="px-4 py-3 text-right font-bold text-rose-500">{acc.daysPastDue} días</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatCurrency(acc.remainingBalance, acc.currency)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={escalateMutation.isPending}
                        onClick={() => escalateMutation.mutate(acc)}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                      >
                        Escalar a Legal
                      </button>
                    </td>
                  </tr>
                ))}
                {candidates.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                      No hay cuentas pendientes con más de 120 días de mora.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'automation' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-5">
              <input value={ruleName} onChange={(e) => setRuleName(e.target.value)} placeholder="Nombre regla" className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
              <input type="number" value={staleDays} onChange={(e) => setStaleDays(e.target.value)} placeholder="Días sin gestión" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
              <input type="number" value={brokenPromises} onChange={(e) => setBrokenPromises(e.target.value)} placeholder="Promesas rotas" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
              <select value={actionType} onChange={(e) => setActionType(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white">
                <option value="ReassignCollector">Reasignar Agente</option>
                <option value="EscalateSupervisor">Escalar a Supervisor</option>
                <option value="EscalateLegal">Escalar a Legal (&gt;120 DPD)</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button type="button" disabled={!ruleName || createRuleMutation.isPending} onClick={() => createRuleMutation.mutate()} className="inline-flex items-center gap-1 rounded-xl bg-[#2583EB] px-3.5 py-2 text-xs font-bold text-white cursor-pointer">
                <Plus className="h-3.5 w-3.5" /> Crear Regla
              </button>
              <button type="button" disabled={runRulesMutation.isPending} onClick={() => runRulesMutation.mutate()} className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white cursor-pointer">
                <Play className="h-3.5 w-3.5" /> Ejecutar Ahora
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {rules.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{r.name}</p>
                  <p className="text-xs text-slate-400">
                    Inactividad ≥ {r.staleDaysThreshold}d · Promesas rotas ≥ {r.brokenPromisesThreshold} · Acción: <strong>{r.actionType}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiClient.delete(`/automation/rules/${r.id}`);
                    toast.success('Regla eliminada.');
                    qc.invalidateQueries({ queryKey: ['automation', 'rules'] });
                  }}
                  className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
