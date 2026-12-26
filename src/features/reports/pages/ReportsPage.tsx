import { BarChart3, CheckCircle2, CreditCard, PhoneCall, Trophy } from 'lucide-react';
import { useBpoKpis } from '@/features/bpo/hooks';
import { AGENT_SPECIALTY_LABELS } from '@/types/enums';
import { formatCurrency } from '@/utils/formatters';

export function ReportsPage() {
  const { data, isLoading } = useBpoKpis(true);

  if (isLoading) {
    return <div className="p-8 text-center text-sm text-slate-400">Cargando reportes y KPIs BPO...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Reportes y KPIs BPO</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Recuperación real (solo pagos conciliados) por tramo de mora, tasa de contacto, promesas y conversión de tarjetas.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Recuperación Real Conciliada</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {formatCurrency(data?.totalReconciledRecovery ?? 0)}
          </p>
          <p className="mt-1 text-xs text-amber-400">
            Reportado sin conciliar: {formatCurrency(data?.totalReportedPending ?? 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tasa de Contacto Efectivo</span>
            <PhoneCall className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{data?.contactRate ?? 0}%</p>
          <p className="mt-1 text-xs text-slate-400">
            Cumplimiento promesas: {data?.promiseFulfillmentRate ?? 0}%
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Conversión Tarjetas</span>
            <CreditCard className="h-4 w-4 text-[#2583EB]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{data?.cardConversionRate ?? 0}%</p>
          <p className="mt-1 text-xs text-emerald-400">
            {data?.cardsActivated ?? 0} activadas de {data?.totalCardLeads ?? 0} leads
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Agentes en Ranking</span>
            <Trophy className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{data?.agentRanking.length ?? 0}</p>
          <p className="mt-1 text-xs text-slate-400">Ordenados por recuperación real</p>
        </div>
      </div>

      {/* Recovery by Delinquency Bucket */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
          <BarChart3 className="h-4 w-4 text-[#2583EB]" /> Recuperación por Tramo de Mora
        </h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-2.5 text-left">Tramo</th>
                <th className="px-4 py-2.5 text-right">Cuentas</th>
                <th className="px-4 py-2.5 text-right">Deuda Total</th>
                <th className="px-4 py-2.5 text-right">Recuperado Conciliado</th>
                <th className="px-4 py-2.5 text-right">% Recuperación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {(data?.recoveryByBucket ?? []).map((b) => (
                <tr key={b.bucket}>
                  <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">{b.bucket}</td>
                  <td className="px-4 py-2.5 text-right">{b.accountsCount}</td>
                  <td className="px-4 py-2.5 text-right">{formatCurrency(b.totalDebt)}</td>
                  <td className="px-4 py-2.5 text-right font-semibold text-emerald-400">
                    {formatCurrency(b.reconciledRecovered)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-bold text-sky-400">{b.recoveryRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Agent Ranking */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
          <Trophy className="h-4 w-4 text-amber-400" /> Ranking de Agentes
        </h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-2.5 text-left">Agente</th>
                <th className="px-4 py-2.5 text-left">Especialidad</th>
                <th className="px-4 py-2.5 text-right">Gestiones</th>
                <th className="px-4 py-2.5 text-right">Tasa Contacto</th>
                <th className="px-4 py-2.5 text-right">Conciliado</th>
                <th className="px-4 py-2.5 text-right">Tarjetas Act.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {(data?.agentRanking ?? []).map((ag) => (
                <tr key={ag.agentId}>
                  <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">{ag.agentName}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-400">
                    {AGENT_SPECIALTY_LABELS[ag.specialty]}
                  </td>
                  <td className="px-4 py-2.5 text-right">{ag.totalActions}</td>
                  <td className="px-4 py-2.5 text-right">{ag.contactRate}%</td>
                  <td className="px-4 py-2.5 text-right font-semibold text-emerald-400">
                    {formatCurrency(ag.reconciledRecovered)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold text-blue-400">
                    {ag.cardsActivated} ({ag.cardConversionRate}%)
                  </td>
                </tr>
              ))}
              {(data?.agentRanking.length ?? 0) === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                    Sin datos de agentes en el período.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
