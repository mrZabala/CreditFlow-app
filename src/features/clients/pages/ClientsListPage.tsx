import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, Search, Sparkles, User } from 'lucide-react';
import { useClients360Paged } from '@/features/bpo/hooks';
import { formatCurrency } from '@/utils/formatters';

export function ClientsListPage() {
  const [search, setSearch] = useState('');
  const [onlyPreapproved, setOnlyPreapproved] = useState(false);
  const [page, setPage] = useState(1);

  const { data, isLoading } = useClients360Paged({
    pageNumber: page,
    pageSize: 20,
    search: search || undefined,
    onlyPreapproved: onlyPreapproved || undefined,
  });

  const items = data?.items ?? [];
  const totalPages = Math.max(1, Math.ceil((data?.totalCount ?? 0) / 20));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Clientes (Vista 360°)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Directorio bancario con aislamiento estricto por agente, cuentas en mora y ofertas preaprobadas.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar por nombre, cédula, teléfono o correo..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-800 dark:bg-slate-900"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setOnlyPreapproved((v) => !v);
            setPage(1);
          }}
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer ${
            onlyPreapproved
              ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400'
              : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <Sparkles className="h-4 w-4" />
          Solo con Tarjeta Preaprobada
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
          <thead className="bg-slate-50 dark:bg-slate-800/60">
            <tr>
              <th className="px-4 py-3 text-left font-semibold">Cliente</th>
              <th className="px-4 py-3 text-left font-semibold">Contacto</th>
              <th className="px-4 py-3 text-left font-semibold">Deuda Pendiente</th>
              <th className="px-4 py-3 text-left font-semibold">Mora Máx.</th>
              <th className="px-4 py-3 text-left font-semibold">Cross-Selling</th>
              <th className="px-4 py-3 text-right font-semibold">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Cargando clientes...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No se encontraron clientes asignados con esos filtros.
                </td>
              </tr>
            ) : (
              items.map((client) => (
                <tr key={client.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2583EB]/15 text-[#2583EB]">
                        <User className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">{client.fullName}</p>
                        <p className="text-xs text-slate-500">{client.documentNumber}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p>{client.phone}</p>
                    <p className="text-slate-500">{client.email}</p>
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    {formatCurrency(client.totalRemainingDebt)}
                    <p className="text-[11px] font-normal text-slate-500">
                      {client.activeAccountsCount} cuenta(s) activa(s)
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        client.maxDaysPastDue >= 90
                          ? 'bg-rose-500/15 text-rose-400'
                          : client.maxDaysPastDue >= 30
                            ? 'bg-amber-500/15 text-amber-400'
                            : 'bg-emerald-500/15 text-emerald-400'
                      }`}
                    >
                      {client.maxDaysPastDue} días
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {client.hasPreapprovedCard ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-400">
                        <CreditCard className="h-3.5 w-3.5" />
                        {client.preapprovedCardName ?? 'Preaprobada'}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/clients/${client.id}`}
                      className="inline-flex rounded-lg bg-[#2583EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1d6fd1]"
                    >
                      Abrir Ficha 360°
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-slate-700 px-3 py-1 text-xs disabled:opacity-40 cursor-pointer"
          >
            Anterior
          </button>
          <span className="text-xs text-slate-400">
            Página {page} de {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-slate-700 px-3 py-1 text-xs disabled:opacity-40 cursor-pointer"
          >
            Siguiente
          </button>
        </div>
      )}
    </div>
  );
}
