import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CreditCard, Kanban, List, Plus, Search, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { bpoApi } from '@/features/bpo/api';
import { useBanks, useCardCatalog, useCardLeads, useClients360Paged } from '@/features/bpo/hooks';
import type { CardLeadDto } from '@/features/bpo/types';
import { useAuth } from '@/features/auth/AuthContext';
import { hasPermission, SecurityPolicies } from '@/config/permissions';
import { CARD_LEAD_STAGE_LABELS, CardLeadStage } from '@/types/enums';
import { formatCurrency } from '@/utils/formatters';

const STAGES: CardLeadStage[] = [
  CardLeadStage.Lead,
  CardLeadStage.Contacted,
  CardLeadStage.OfferPresented,
  CardLeadStage.Documentation,
  CardLeadStage.Approved,
  CardLeadStage.DeliveredActivated,
  CardLeadStage.Rejected,
];

export function CardSalesPipelinePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canValidate = hasPermission(user, SecurityPolicies.CanApproveOperations);

  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [search, setSearch] = useState('');
  const [bankId, setBankId] = useState<number | undefined>(undefined);

  const [movingLead, setMovingLead] = useState<CardLeadDto | null>(null);
  const [targetStage, setTargetStage] = useState<CardLeadStage>(CardLeadStage.Contacted);
  const [approvedLimit, setApprovedLimit] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [stageNotes, setStageNotes] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [newClientId, setNewClientId] = useState('');
  const [newCardCatalogId, setNewCardCatalogId] = useState('');
  const [newNotes, setNewNotes] = useState('');

  const { data: leads = [], isLoading } = useCardLeads({ bankId, search: search || undefined });
  const { data: banks = [] } = useBanks();
  const { data: catalog = [] } = useCardCatalog();
  const { data: clientsPage } = useClients360Paged({ pageNumber: 1, pageSize: 50 });

  const moveMutation = useMutation({
    mutationFn: () =>
      bpoApi.moveCardLeadStage(movingLead!.id, {
        stage: targetStage,
        approvedLimit: approvedLimit ? Number(approvedLimit) : undefined,
        rejectionReason: rejectionReason || undefined,
        notes: stageNotes || undefined,
      }),
    onSuccess: () => {
      toast.success('Etapa actualizada correctamente.');
      qc.invalidateQueries({ queryKey: ['bpo', 'card-leads'] });
      qc.invalidateQueries({ queryKey: ['bpo', 'my-day'] });
      setMovingLead(null);
      setRejectionReason('');
      setStageNotes('');
      setApprovedLimit('');
    },
    onError: (err: Error) => toast.error(err.message || 'No se pudo mover la etapa.'),
  });

  const validateMutation = useMutation({
    mutationFn: (id: number) => bpoApi.validateCardLead(id),
    onSuccess: () => {
      toast.success('Venta validada por Supervisor.');
      qc.invalidateQueries({ queryKey: ['bpo', 'card-leads'] });
    },
    onError: (err: Error) => toast.error(err.message || 'Error al validar venta.'),
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const card = catalog.find((c) => c.id === Number(newCardCatalogId));
      return bpoApi.createCardLead({
        clientId: Number(newClientId),
        bankId: card?.bankId,
        cardCatalogId: card?.id,
        source: 'Manual',
        notes: newNotes || undefined,
      });
    },
    onSuccess: () => {
      toast.success('Oportunidad creada en el pipeline.');
      qc.invalidateQueries({ queryKey: ['bpo', 'card-leads'] });
      setCreateOpen(false);
      setNewClientId('');
      setNewCardCatalogId('');
      setNewNotes('');
    },
    onError: (err: Error) => toast.error(err.message || 'No se pudo crear el lead.'),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Venta de Tarjetas (Pipeline)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Seguimiento de campañas de colocación y cross-selling desde Lead hasta Activación.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                viewMode === 'kanban' ? 'bg-[#2583EB] text-white' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" /> Kanban
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                viewMode === 'list' ? 'bg-[#2583EB] text-white' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <List className="h-3.5 w-3.5" /> Lista
            </button>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2583EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1d6fd1] cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Nuevo Lead
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente, cédula o teléfono..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-800 dark:bg-slate-900"
          />
        </div>
        <select
          value={bankId ?? ''}
          onChange={(e) => setBankId(e.target.value ? Number(e.target.value) : undefined)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <option value="">Todos los bancos</option>
          {banks.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-400">
          Cargando pipeline de tarjetas...
        </div>
      ) : viewMode === 'kanban' ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {STAGES.map((stage) => {
            const stageLeads = leads.filter((l) => l.stage === stage);
            return (
              <div
                key={stage}
                className="w-72 shrink-0 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/70"
              >
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    {CARD_LEAD_STAGE_LABELS[stage]}
                  </h3>
                  <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-bold dark:bg-slate-800">
                    {stageLeads.length}
                  </span>
                </div>
                <div className="space-y-3">
                  {stageLeads.map((lead) => (
                    <div
                      key={lead.id}
                      className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/clients/${lead.clientId}`}
                          className="text-sm font-semibold text-slate-900 hover:text-[#2583EB] dark:text-white"
                        >
                          {lead.clientName}
                        </Link>
                        {lead.isValidatedBySupervisor && (
                          <span title="Validada por Supervisor">
                            <ShieldCheck className="h-4 w-4 text-emerald-500" />
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">{lead.clientDocumentNumber}</p>
                      <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                        <CreditCard className="h-3.5 w-3.5 text-[#2583EB]" />
                        <span className="truncate">{lead.cardCatalogName ?? 'Tarjeta Preaprobada'}</span>
                      </div>
                      {(lead.approvedLimit ?? lead.preapprovedLimit) && (
                        <p className="mt-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          Límite: {formatCurrency(lead.approvedLimit ?? lead.preapprovedLimit ?? 0)}
                        </p>
                      )}
                      {lead.assignedAgentName && (
                        <p className="mt-1 text-[11px] text-slate-500">Agente: {lead.assignedAgentName}</p>
                      )}
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setMovingLead(lead);
                            setTargetStage(lead.stage);
                            setApprovedLimit(String(lead.approvedLimit ?? lead.preapprovedLimit ?? ''));
                            setStageNotes(lead.notes ?? '');
                          }}
                          className="rounded-lg bg-[#2583EB]/15 px-2.5 py-1 text-xs font-semibold text-[#2583EB] hover:bg-[#2583EB]/25 cursor-pointer"
                        >
                          Mover etapa
                        </button>
                        {canValidate &&
                          !lead.isValidatedBySupervisor &&
                          (lead.stage === CardLeadStage.Approved ||
                            lead.stage === CardLeadStage.DeliveredActivated) && (
                            <button
                              type="button"
                              onClick={() => validateMutation.mutate(lead.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2 py-1 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/25 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Validar
                            </button>
                          )}
                      </div>
                    </div>
                  ))}
                  {stageLeads.length === 0 && (
                    <p className="py-6 text-center text-xs text-slate-500">Sin oportunidades</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Cliente</th>
                <th className="px-4 py-3 text-left font-semibold">Tarjeta / Banco</th>
                <th className="px-4 py-3 text-left font-semibold">Etapa</th>
                <th className="px-4 py-3 text-left font-semibold">Límite</th>
                <th className="px-4 py-3 text-left font-semibold">Agente</th>
                <th className="px-4 py-3 text-right font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {leads.map((lead) => (
                <tr key={lead.id}>
                  <td className="px-4 py-3">
                    <Link to={`/clients/${lead.clientId}`} className="font-semibold hover:text-[#2583EB]">
                      {lead.clientName}
                    </Link>
                    <p className="text-xs text-slate-500">{lead.clientDocumentNumber}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p>{lead.cardCatalogName ?? 'Preaprobada'}</p>
                    <p className="text-xs text-slate-500">{lead.bankName ?? '—'}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-blue-500/15 px-2.5 py-1 text-xs font-semibold text-blue-400">
                      {CARD_LEAD_STAGE_LABELS[lead.stage]}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-emerald-400">
                    {formatCurrency(lead.approvedLimit ?? lead.preapprovedLimit ?? 0)}
                  </td>
                  <td className="px-4 py-3 text-xs">{lead.assignedAgentName ?? 'Sin asignar'}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMovingLead(lead);
                        setTargetStage(lead.stage);
                      }}
                      className="rounded-lg bg-[#2583EB] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                    >
                      Cambiar etapa
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Move Stage Modal */}
      {movingLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Actualizar Etapa — {movingLead.clientName}</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Nueva Etapa</label>
                <select
                  value={targetStage}
                  onChange={(e) => setTargetStage(Number(e.target.value) as CardLeadStage)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  {STAGES.map((s) => (
                    <option key={s} value={s}>{CARD_LEAD_STAGE_LABELS[s]}</option>
                  ))}
                </select>
              </div>
              {(targetStage === CardLeadStage.Approved || targetStage === CardLeadStage.DeliveredActivated) && (
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Límite Aprobado</label>
                  <input
                    type="number"
                    value={approvedLimit}
                    onChange={(e) => setApprovedLimit(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              )}
              {targetStage === CardLeadStage.Rejected && (
                <div>
                  <label className="block text-xs font-semibold text-rose-400 mb-1">Motivo de Rechazo (obligatorio)</label>
                  <textarea
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    rows={2}
                    className="w-full rounded-xl border border-rose-500/50 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Observaciones</label>
                <textarea
                  value={stageNotes}
                  onChange={(e) => setStageNotes(e.target.value)}
                  rows={2}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMovingLead(null)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={moveMutation.isPending}
                onClick={() => moveMutation.mutate()}
                className="rounded-xl bg-[#2583EB] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Lead Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Nuevo Lead de Tarjeta</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Cliente</label>
                <select
                  value={newClientId}
                  onChange={(e) => setNewClientId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  <option value="">Selecciona un cliente...</option>
                  {(clientsPage?.items ?? []).map((c) => (
                    <option key={c.id} value={c.id}>{c.fullName} ({c.documentNumber})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Tarjeta del Catálogo</label>
                <select
                  value={newCardCatalogId}
                  onChange={(e) => setNewCardCatalogId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  <option value="">Selecciona una tarjeta...</option>
                  {catalog.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} — {c.bankName}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Notas</label>
                <textarea
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  rows={2}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!newClientId || createMutation.isPending}
                onClick={() => createMutation.mutate()}
                className="rounded-xl bg-[#2583EB] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
              >
                Crear Lead
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
