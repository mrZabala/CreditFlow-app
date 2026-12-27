import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  PhoneCall,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useMyDayQueue } from '@/features/bpo/hooks';
import { CARD_LEAD_STAGE_LABELS, PORTFOLIO_ACCOUNT_STATUS_LABELS } from '@/types/enums';
import { formatCurrency, formatDate } from '@/utils/formatters';

type TabKey = 'callbacks' | 'promisesToday' | 'brokenPromises' | 'critical' | 'leads';

export function MyDayPage() {
  const { data, isLoading, refetch, isFetching } = useMyDayQueue(true);
  const [tab, setTab] = useState<TabKey>('promisesToday');

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const allPromises = data?.promisesDueOrOverdue ?? [];
  const brokenPromises = allPromises.filter(
    (p) => p.nextPromiseDate && new Date(p.nextPromiseDate).getTime() < startOfToday.getTime(),
  );
  const promisesToday = allPromises.filter(
    (p) => !p.nextPromiseDate || new Date(p.nextPromiseDate).getTime() >= startOfToday.getTime(),
  );

  const tabs: Array<{ key: TabKey; label: string; count: number; icon: typeof PhoneCall }> = [
    { key: 'promisesToday', label: 'Promesas de Hoy', count: promisesToday.length, icon: CalendarClock },
    { key: 'brokenPromises', label: 'Promesas Incumplidas', count: brokenPromises.length, icon: AlertTriangle },
    { key: 'callbacks', label: 'Llamadas Agendadas', count: data?.callbacksToday.length ?? 0, icon: PhoneCall },
    { key: 'critical', label: 'Atraso Alto (+60 días)', count: data?.criticalDelinquencyAccounts.length ?? 0, icon: AlertTriangle },
    { key: 'leads', label: 'Prospectos de Tarjetas', count: data?.priorityCardLeads.length ?? 0, icon: CreditCard },
  ];

  const activeAccounts =
    tab === 'callbacks'
      ? data?.callbacksToday ?? []
      : tab === 'promisesToday'
        ? promisesToday
        : tab === 'brokenPromises'
          ? brokenPromises
          : tab === 'critical'
            ? data?.criticalDelinquencyAccounts ?? []
            : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Mi Día
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Agenda diaria con promesas que vencen hoy, promesas incumplidas, llamadas agendadas y casos urgentes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          Actualizar cola
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Recuperación Conciliada (Mes)</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {formatCurrency(data?.reconciledRecoveryThisMonth ?? 0)}
          </p>
          <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
            Reportado pendiente: {formatCurrency(data?.reportedPendingThisMonth ?? 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Tarjetas Activadas (Mes)</span>
            <Sparkles className="h-4 w-4 text-[#2583EB]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {data?.cardsActivatedThisMonth ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Prospectos prioritarios: {data?.priorityCardLeads.length ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Gestiones Realizadas Hoy</span>
            <PhoneCall className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {data?.actionsToday ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Llamadas agendadas hoy: {data?.callbacksToday.length ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Alertas Prioritarias</span>
            <AlertTriangle className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {(data?.promisesDueOrOverdue.length ?? 0) + (data?.criticalDelinquencyAccounts.length ?? 0)}
          </p>
          <p className="mt-1 text-xs text-rose-500">
            Promesas hoy/vencidas + mora 60+ días
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition cursor-pointer ${
                active
                  ? 'bg-[#2583EB] text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {item.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Cargando tu cola de trabajo...</div>
        ) : tab === 'leads' ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">Cliente</th>
                  <th className="px-4 py-3 text-left font-semibold">Tarjeta / Banco</th>
                  <th className="px-4 py-3 text-left font-semibold">Límite Preaprobado</th>
                  <th className="px-4 py-3 text-left font-semibold">Etapa</th>
                  <th className="px-4 py-3 text-right font-semibold">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {(data?.priorityCardLeads ?? []).map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900 dark:text-white">{lead.clientName}</p>
                      <p className="text-xs text-slate-500">{lead.clientDocumentNumber} · {lead.clientPhone}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{lead.cardCatalogName ?? 'Oferta Preaprobada'}</p>
                      <p className="text-xs text-slate-500">{lead.bankName ?? 'Banco'}</p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-emerald-600 dark:text-emerald-400">
                      {lead.preapprovedLimit ? formatCurrency(lead.preapprovedLimit) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-blue-500/15 px-2.5 py-1 text-xs font-semibold text-blue-400">
                        {CARD_LEAD_STAGE_LABELS[lead.stage]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <Link
                        to={`/clients/${lead.clientId}`}
                        className="inline-flex rounded-lg bg-[#2583EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1d6fd1]"
                      >
                        Ficha 360°
                      </Link>
                      <Link
                        to="/card-sales"
                        className="inline-flex rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                      >
                        Seguimiento
                      </Link>
                    </td>
                  </tr>
                ))}
                {(data?.priorityCardLeads.length ?? 0) === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      No tienes leads de tarjetas pendientes hoy.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">Deudor / Cuenta</th>
                  <th className="px-4 py-3 text-left font-semibold">Banco / Producto</th>
                  <th className="px-4 py-3 text-left font-semibold">Saldo Pendiente</th>
                  <th className="px-4 py-3 text-left font-semibold">Días Mora</th>
                  <th className="px-4 py-3 text-left font-semibold">Estado / Seguimiento</th>
                  <th className="px-4 py-3 text-right font-semibold">Gestionar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {activeAccounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900 dark:text-white">{acc.debtorName}</p>
                      <p className="text-xs text-slate-500">
                        {acc.documentNumber} · {acc.externalAccountNumber}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{acc.sourceEntity}</p>
                      <p className="text-xs text-slate-500">{acc.productName ?? 'Producto bancario'}</p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                      {formatCurrency(acc.remainingBalance, acc.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          acc.daysPastDue >= 90
                            ? 'bg-rose-500/15 text-rose-400'
                            : acc.daysPastDue >= 60
                              ? 'bg-amber-500/15 text-amber-400'
                              : 'bg-sky-500/15 text-sky-400'
                        }`}
                      >
                        {acc.daysPastDue} días
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-semibold">
                        {PORTFOLIO_ACCOUNT_STATUS_LABELS[acc.status]}
                      </p>
                      {acc.nextCallbackDate && (
                        <p className="text-[11px] text-sky-400">
                          Llamar el: {formatDate(acc.nextCallbackDate)}
                        </p>
                      )}
                      {acc.nextPromiseDate && (
                        <p className="text-[11px] text-amber-400">
                          Promesa: {formatDate(acc.nextPromiseDate)} ({formatCurrency(acc.nextPromiseAmount ?? 0)})
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {acc.clientId ? (
                        <Link
                          to={`/clients/${acc.clientId}`}
                          className="inline-flex rounded-lg bg-[#2583EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1d6fd1]"
                        >
                          Atender caso
                        </Link>
                      ) : (
                        <Link
                          to="/collections"
                          className="inline-flex rounded-lg bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-600"
                        >
                          Cobranza
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
                {activeAccounts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Sin casos pendientes en esta cola.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
