import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Eye, RefreshCw, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/axios';
import { formatDateTime } from '@/utils/formatters';

interface AuditRow {
  id: number;
  userId?: number | null;
  userName: string;
  userRole: string;
  module: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  oldValuesJson?: string | null;
  newValuesJson?: string | null;
  ipAddress?: string | null;
  createdAtUtc: string;
}

interface AuditPagedResponse {
  items: AuditRow[];
  pageNumber: number;
  pageSize: number;
  totalCount: number;
}

interface AuditSummaryResponse {
  totalLast30Days: number;
  byModule: { module: string; count: number }[];
  byRole: { role: string; count: number }[];
  topActors: { userName: string; count: number }[];
}

export function AuditCenterPage() {
  const [moduleFilter, setModuleFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [pageNumber, setPageNumber] = useState(1);
  const [selectedRow, setSelectedRow] = useState<AuditRow | null>(null);

  const summaryQuery = useQuery<AuditSummaryResponse>({
    queryKey: ['audit-summary'],
    queryFn: async () => (await apiClient.get<AuditSummaryResponse>('/audit/summary')).data,
  });

  const logsQuery = useQuery<AuditPagedResponse>({
    queryKey: ['audit-logs', moduleFilter, roleFilter, search, from, to, pageNumber],
    queryFn: async () =>
      (
        await apiClient.get<AuditPagedResponse>('/audit', {
          params: {
            module: moduleFilter || undefined,
            role: roleFilter || undefined,
            search: search.trim() || undefined,
            from: from || undefined,
            to: to || undefined,
            pageNumber,
            pageSize: 25,
          },
        })
      ).data,
  });

  const handleExportCsv = async () => {
    try {
      const res = await apiClient.get<Blob>('/audit/export', {
        params: {
          module: moduleFilter || undefined,
          role: roleFilter || undefined,
          search: search.trim() || undefined,
          from: from || undefined,
          to: to || undefined,
        },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `auditoria_creditflow_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Auditoría exportada a CSV (evento registrado).');
      void logsQuery.refetch();
    } catch {
      toast.error('No se pudo exportar la auditoría.');
    }
  };

  const items = logsQuery.data?.items || [];
  const totalCount = logsQuery.data?.totalCount || 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / 25));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldAlert className="h-6 w-6 text-[#2583EB]" /> Auditoría General Inmutable
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Trazabilidad completa de cargas de cartera, asignaciones, gestiones de agentes, pagos, conciliaciones y accesos.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void logsQuery.refetch()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Actualizar
          </button>
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Exportar CSV
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      {summaryQuery.data && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="text-xs text-slate-500">Eventos Registrados (30 días)</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
              {summaryQuery.data.totalLast30Days}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="text-xs text-slate-500 mb-1.5">Actividad por Módulo</p>
            <div className="flex flex-wrap gap-1.5">
              {summaryQuery.data.byModule.slice(0, 5).map((m) => (
                <span key={m.module} className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold">
                  {m.module}: {m.count}
                </span>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="text-xs text-slate-500 mb-1.5">Usuarios Más Activos</p>
            <div className="flex flex-wrap gap-1.5">
              {summaryQuery.data.topActors.slice(0, 4).map((a) => (
                <span key={a.userName} className="rounded-lg bg-[#2583EB]/10 text-[#2583EB] px-2 py-0.5 text-[11px] font-semibold">
                  {a.userName} ({a.count})
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs">
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPageNumber(1); }}
          placeholder="Buscar usuario, cuenta, acción o resumen..."
          className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
        />
        <select
          value={moduleFilter}
          onChange={(e) => { setModuleFilter(e.target.value); setPageNumber(1); }}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
        >
          <option value="">Todos los módulos</option>
          <option value="Carteras">Carteras</option>
          <option value="Asignacion">Asignación</option>
          <option value="Cobranza">Cobranza</option>
          <option value="Pagos">Pagos</option>
          <option value="Seguridad">Seguridad</option>
          <option value="Auditoria">Auditoría</option>
        </select>
        <select
          value={roleFilter}
          onChange={(e) => { setRoleFilter(e.target.value); setPageNumber(1); }}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
        >
          <option value="">Todos los roles</option>
          <option value="TenantAdmin">Administrador</option>
          <option value="Supervisor">Supervisor</option>
          <option value="Collector">Agente</option>
          <option value="Auditor">Auditor</option>
        </select>
        <div className="flex gap-1.5">
          <input
            type="date"
            value={from}
            onChange={(e) => { setFrom(e.target.value); setPageNumber(1); }}
            className="w-1/2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-white"
          />
          <input
            type="date"
            value={to}
            onChange={(e) => { setTo(e.target.value); setPageNumber(1); }}
            className="w-1/2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-xs">
          <thead className="bg-slate-50 dark:bg-slate-950 text-left text-slate-500">
            <tr>
              <th className="px-4 py-3">Fecha (UTC)</th>
              <th className="px-4 py-3">Usuario / Rol</th>
              <th className="px-4 py-3">Módulo / Acción</th>
              <th className="px-4 py-3">Resumen</th>
              <th className="px-4 py-3">IP</th>
              <th className="px-4 py-3 text-right">Detalle</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  No hay eventos de auditoría para los filtros seleccionados.
                </td>
              </tr>
            ) : (
              items.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-2.5 whitespace-nowrap text-slate-500">{formatDateTime(r.createdAtUtc)}</td>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-slate-900 dark:text-white">{r.userName}</p>
                    <p className="text-[11px] text-slate-400">{r.userRole}</p>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="rounded bg-[#2583EB]/10 px-1.5 py-0.5 font-semibold text-[#2583EB] mr-1">
                      {r.module}
                    </span>
                    <span className="font-mono text-slate-600 dark:text-slate-300">{r.action}</span>
                  </td>
                  <td className="px-4 py-2.5 max-w-md">{r.summary}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-400">{r.ipAddress || '—'}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedRow(r)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-semibold text-[#2583EB] cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" /> Diff
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>Página {pageNumber} de {totalPages} ({totalCount} eventos)</span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pageNumber <= 1}
              onClick={() => setPageNumber((p) => p - 1)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 disabled:opacity-50 cursor-pointer"
            >
              Anterior
            </button>
            <button
              type="button"
              disabled={pageNumber >= totalPages}
              onClick={() => setPageNumber((p) => p + 1)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 disabled:opacity-50 cursor-pointer"
            >
              Siguiente
            </button>
          </div>
        </div>
      )}

      {/* Diff Modal */}
      {selectedRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setSelectedRow(null)}>
          <div
            className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Evento #{selectedRow.id} · {selectedRow.module} / {selectedRow.action}
              </h3>
              <button type="button" onClick={() => setSelectedRow(null)} className="text-xs text-slate-400 cursor-pointer">
                Cerrar ✕
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">{selectedRow.summary}</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div>
                <p className="font-semibold text-rose-500 mb-1">Antes (OldValues)</p>
                <pre className="max-h-60 overflow-auto rounded-xl bg-slate-50 dark:bg-slate-950 p-3 font-mono text-[11px]">
                  {selectedRow.oldValuesJson || '—'}
                </pre>
              </div>
              <div>
                <p className="font-semibold text-emerald-500 mb-1">Después (NewValues)</p>
                <pre className="max-h-60 overflow-auto rounded-xl bg-slate-50 dark:bg-slate-950 p-3 font-mono text-[11px]">
                  {selectedRow.newValuesJson || '—'}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
