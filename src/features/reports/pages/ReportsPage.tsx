import { useState } from 'react';
import { BarChart3, CheckCircle2, CreditCard, Download, FileSpreadsheet, PhoneCall, Trophy } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/axios';
import { useBpoKpis } from '@/features/bpo/hooks';
import { AGENT_SPECIALTY_LABELS } from '@/types/enums';
import { formatCurrency } from '@/utils/formatters';

export function ReportsPage() {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const { data, isLoading } = useBpoKpis(true, fromDate || undefined, toDate || undefined);

  const downloadServerReport = async (key: string, endpoint: string, fileName: string) => {
    setDownloadingKey(key);
    try {
      const params: Record<string, string> = {};
      if (fromDate) params.from = fromDate;
      if (toDate) params.to = toDate;
      const res = await apiClient.get(endpoint, { params, responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Reporte descargado correctamente.');
    } catch {
      toast.error('No se pudo descargar el reporte.');
    } finally {
      setDownloadingKey(null);
    }
  };

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ['Agente', 'Especialidad', 'Gestiones', 'Tasa Contacto (%)', 'Recuperado Conciliado', 'Tarjetas Activadas'],
      ...data.agentRanking.map((ag) => [
        `"${ag.agentName.replace(/"/g, '""')}"`,
        AGENT_SPECIALTY_LABELS[ag.specialty] ?? ag.specialty,
        String(ag.totalActions),
        String(ag.contactRate),
        String(ag.reconciledRecovered),
        String(ag.cardsActivated),
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `creditflow-reporte-bpo-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return <div className="p-8 text-center text-sm text-slate-400">Cargando reportes...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Reportes e Indicadores</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Recuperación real (solo pagos conciliados) por tramo de mora, tasa de contacto, promesas y conversión de tarjetas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="Fecha desde"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="Fecha hasta"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          />
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2583EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1d6fd1] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Exportar CSV
          </button>
        </div>
      </div>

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
            {data?.cardsActivated ?? 0} activadas de {data?.totalCardLeads ?? 0} prospectos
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

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <FileSpreadsheet className="h-4 w-4 text-[#059669]" /> Reportes listos para descargar (Excel / CSV)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Archivos listos para compartir con bancos o gerencia usando el rango de fechas seleccionado.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={downloadingKey !== null}
              onClick={() =>
                void downloadServerReport(
                  'agents',
                  '/reports/export/agent-productivity',
                  `productividad-agentes-${new Date().toISOString().slice(0, 10)}.csv`,
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              {downloadingKey === 'agents' ? 'Descargando...' : 'Productividad por agente'}
            </button>
            <button
              type="button"
              disabled={downloadingKey !== null}
              onClick={() =>
                void downloadServerReport(
                  'entities',
                  '/reports/export/recovery-by-entity',
                  `cartera-por-banco-${new Date().toISOString().slice(0, 10)}.csv`,
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              {downloadingKey === 'entities' ? 'Descargando...' : 'Cartera por banco'}
            </button>
            <button
              type="button"
              disabled={downloadingKey !== null}
              onClick={() =>
                void downloadServerReport(
                  'promises',
                  '/reports/export/broken-promises',
                  `promesas-incumplidas-${new Date().toISOString().slice(0, 10)}.csv`,
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              {downloadingKey === 'promises' ? 'Descargando...' : 'Promesas incumplidas'}
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
          <BarChart3 className="h-4 w-4 text-[#2583EB]" /> Recuperación por Días de Atraso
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
