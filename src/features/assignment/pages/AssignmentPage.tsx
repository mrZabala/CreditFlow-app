import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Shuffle, Users } from 'lucide-react';
import { toast } from 'sonner';
import { bpoApi } from '@/features/bpo/api';
import { useCardLeads } from '@/features/bpo/hooks';
import { usePortfolioBatchesPaged } from '@/features/portfolios/hooks';
import { useCollectorsList } from '@/features/users/hooks';
import { apiClient } from '@/lib/axios';
import { SplitStrategy } from '@/types/enums';
import { formatCurrency } from '@/utils/formatters';

export function AssignmentPage() {
  const qc = useQueryClient();
  const { data: portfoliosPage } = usePortfolioBatchesPaged({ pageNumber: 1, pageSize: 30 });
  const { data: leads = [] } = useCardLeads();
  const { data: agents = [] } = useCollectorsList(true);

  const [selectedBatchId, setSelectedBatchId] = useState<number | ''>('');
  const [strategy, setStrategy] = useState<SplitStrategy>(SplitStrategy.BalancedByAmount);
  const [selectedAgentIds, setSelectedAgentIds] = useState<number[]>([]);
  const [selectedLeadIds, setSelectedLeadIds] = useState<number[]>([]);

  const assignBatchMutation = useMutation({
    mutationFn: () =>
      apiClient
        .post<{ assignedTotal: number }>(`/portfolios/${Number(selectedBatchId)}/assign`, {
          collectorIds: selectedAgentIds,
          strategy,
          onlyUnassigned: true,
        })
        .then((r) => r.data),
    onSuccess: (res) => {
      toast.success(`Se asignaron ${res.assignedTotal} cuentas equitativamente.`);
      qc.invalidateQueries({ queryKey: ['portfolios'] });
    },
    onError: (err: Error) => toast.error(err.message || 'No se pudo distribuir la cartera.'),
  });

  const assignLeadsMutation = useMutation({
    mutationFn: () => bpoApi.bulkAssignCardLeads(selectedLeadIds, selectedAgentIds),
    onSuccess: (res) => {
      toast.success(`Se asignaron ${res.assignedCount} leads de tarjetas.`);
      qc.invalidateQueries({ queryKey: ['bpo', 'card-leads'] });
      setSelectedLeadIds([]);
    },
    onError: (err: Error) => toast.error(err.message || 'No se pudieron asignar los leads.'),
  });

  const toggleAgent = (id: number) =>
    setSelectedAgentIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const toggleLead = (id: number) =>
    setSelectedLeadIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const unassignedLeads = leads.filter((l) => !l.assignedAgentId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Asignación y Campañas
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Distribución equitativa de cuentas de cobranza y leads de tarjetas a tus agentes.
        </p>
      </div>

      {/* Agent Selection */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 mb-3">
          <Users className="h-4 w-4 text-[#2583EB]" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            1. Selecciona los Agentes destino ({selectedAgentIds.length} seleccionados)
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {agents.map((ag) => {
            const active = selectedAgentIds.includes(ag.id);
            return (
              <button
                key={ag.id}
                type="button"
                onClick={() => toggleAgent(ag.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'border-[#2583EB] bg-[#2583EB]/15 text-[#60A5FA]'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                {ag.fullName} (@{ag.username})
              </button>
            );
          })}
          {agents.length === 0 && (
            <p className="text-xs text-slate-500">No hay agentes activos en esta empresa.</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Portfolio Distribution */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Distribuir Cartera de Cobranza
          </h2>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Lote / Cartera</label>
            <select
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value ? Number(e.target.value) : '')}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">Selecciona una cartera...</option>
              {(portfoliosPage?.items ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.batchCode} — {b.name} ({b.unassignedRecords} sin asignar)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Estrategia</label>
            <select
              value={strategy}
              onChange={(e) => setStrategy(Number(e.target.value) as SplitStrategy)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value={SplitStrategy.BalancedByAmount}>Balanceado por monto de deuda</option>
              <option value={SplitStrategy.EqualCount}>Partes iguales por cantidad de cuentas</option>
            </select>
          </div>
          <button
            type="button"
            disabled={!selectedBatchId || selectedAgentIds.length === 0 || assignBatchMutation.isPending}
            onClick={() => assignBatchMutation.mutate()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2583EB] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
          >
            <Shuffle className="h-4 w-4" /> Distribuir cuentas automáticamente
          </button>
        </div>

        {/* Card Leads Distribution */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Asignar Leads de Tarjetas ({unassignedLeads.length} sin asignar)
            </h2>
            {unassignedLeads.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedLeadIds(unassignedLeads.map((l) => l.id))}
                className="text-xs font-semibold text-[#2583EB] hover:underline cursor-pointer"
              >
                Seleccionar todos
              </button>
            )}
          </div>
          <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {leads.map((lead) => (
              <label
                key={lead.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-800 cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedLeadIds.includes(lead.id)}
                    onChange={() => toggleLead(lead.id)}
                  />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{lead.clientName}</p>
                    <p className="text-slate-500">
                      {lead.cardCatalogName ?? 'Preaprobada'} · {formatCurrency(lead.preapprovedLimit ?? 0)}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] text-slate-400">
                  {lead.assignedAgentName ?? 'Sin asignar'}
                </span>
              </label>
            ))}
          </div>
          <button
            type="button"
            disabled={selectedLeadIds.length === 0 || selectedAgentIds.length === 0 || assignLeadsMutation.isPending}
            onClick={() => assignLeadsMutation.mutate()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
          >
            <Shuffle className="h-4 w-4" /> Asignar {selectedLeadIds.length} lead(s)
          </button>
        </div>
      </div>
    </div>
  );
}
