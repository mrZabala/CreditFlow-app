import { useState } from 'react';
import { Archive, CalendarClock, Pencil, Plus, Target, UsersRound } from 'lucide-react';
import { toast } from 'sonner';
import { isApiError } from '@/lib/errorNormalizer';
import { formatCurrency, formatDate, formatNumber, formatPercent } from '@/utils/formatters';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import { CardSkeleton, EmptyState, ErrorState, PageHeader } from '@/components/common/States';
import { ConfirmDialog } from '@/components/modals/Modal';
import {
  CollectorGoalModal,
  type CollectorGoalTarget,
} from '@/features/teams/components/CollectorGoalModal';
import { TeamFormModal } from '@/features/teams/components/TeamFormModal';
import { useArchiveTeam, useTeamsList } from '@/features/teams/hooks';
import type { CollectorTeamDto } from '@/features/teams/types';

export function TeamsManagementPage() {
  const teamsQuery = useTeamsList();
  const archiveMutation = useArchiveTeam();

  const [formOpen, setFormOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<CollectorTeamDto | null>(null);
  const [archivingTeam, setArchivingTeam] = useState<CollectorTeamDto | null>(null);
  const [goalTarget, setGoalTarget] = useState<CollectorGoalTarget | null>(null);

  const handleConfirmArchive = async () => {
    if (!archivingTeam) return;
    try {
      await archiveMutation.mutateAsync(archivingTeam.id);
      toast.success(`Equipo "${archivingTeam.name}" archivado.`);
      setArchivingTeam(null);
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo archivar el equipo.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Equipos de Gestores y Metas"
        description="Crea equipos de cobros, asigna metas grupales e individuales y monitorea cuánto recolecta cada gestor."
        actions={
          <Button
            onClick={() => {
              setEditingTeam(null);
              setFormOpen(true);
            }}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Nuevo equipo
          </Button>
        }
      />

      {teamsQuery.isLoading ? (
        <CardSkeleton count={3} />
      ) : teamsQuery.isError ? (
        <ErrorState
          error={teamsQuery.error}
          title="No se pudieron cargar los equipos"
          onRetry={() => void teamsQuery.refetch()}
        />
      ) : (teamsQuery.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon={<UsersRound className="h-6 w-6" />}
          title="No hay equipos de gestores creados"
          description="Crea tu primer equipo para organizar gestores por banco, tipo de cobro o zona."
          action={
            <Button
              onClick={() => {
                setEditingTeam(null);
                setFormOpen(true);
              }}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Crear equipo
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {(teamsQuery.data ?? []).map((team) => {
            const members = team.members ?? [];
            const goalPct = team.goalCompletionPercentage ?? 0;
            const collected = team.collectedAmount ?? 0;
            const assignedClients = team.totalAssignedClients ?? 0;
            const attendedClients = team.totalAttendedClients ?? 0;
            const memberCount = team.memberCount ?? members.length;
            const pct = Math.min(100, Math.round(goalPct));
            const coveragePct =
              assignedClients > 0 ? Math.round((attendedClients / assignedClients) * 100) : 0;
            return (
              <Card key={team.id}>
                <CardHeader
                  title={team.name}
                  description={team.description || 'Equipo de gestión de cobros'}
                  action={
                    <div className="flex items-center gap-1">
                      <Badge tone={team.active ? 'success' : 'neutral'}>
                        {team.active ? 'Activo' : 'Archivado'}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTeam(team);
                          setFormOpen(true);
                        }}
                        aria-label={`Editar equipo ${team.name}`}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#002F6C] dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setArchivingTeam(team)}
                        aria-label={`Archivar equipo ${team.name}`}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-[#CE1126] cursor-pointer"
                      >
                        <Archive className="h-4 w-4" />
                      </button>
                    </div>
                  }
                />

                {/* Team goal progress */}
                <div className="space-y-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-950">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      Recolección del equipo
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <CalendarClock className="h-3.5 w-3.5" />
                      Vence: {formatDate(team.goalDueDate)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between tabular-nums">
                    <span className="text-lg font-bold text-[#2583EB]">
                      {formatCurrency(collected, team.currency)}
                    </span>
                    <span className="text-xs text-slate-500">
                      Meta: <strong>{formatCurrency(team.teamGoalAmount, team.currency)}</strong> (
                      {formatPercent(goalPct, 1)})
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-[#2583EB] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-slate-500 tabular-nums">
                    <span>
                      Clientes atendidos: <strong>{formatNumber(attendedClients)}</strong> /{' '}
                      {formatNumber(assignedClients)} ({coveragePct}%)
                    </span>
                    <span>
                      <strong>{memberCount}</strong> gestor(es)
                    </span>
                  </div>
                </div>

                {/* Team members live performance */}
                <div className="mt-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Rendimiento por gestor
                  </p>
                  {members.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Sin gestores asignados a este equipo todavía.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {members.map((member) => (
                        <div
                          key={member.userId}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {member.fullName}
                            </p>
                            <p className="text-slate-500 tabular-nums">
                              Atendidos: {member.attendedClientsCount}/{member.assignedClientsCount}{' '}
                              · Meta clientes: {member.targetClientsCount}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right tabular-nums">
                              <p className="font-bold text-[#002F6C] dark:text-[#38D4E2]">
                                {formatCurrency(member.collectedAmount, team.currency)}
                              </p>
                              <p className="text-slate-500">
                                de {formatCurrency(member.collectionGoalAmount, team.currency)} (
                                {formatPercent(member.goalCompletionPercentage, 0)})
                              </p>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setGoalTarget({
                                  userId: member.userId,
                                  fullName: member.fullName,
                                  username: member.username,
                                  collectionGoalAmount: member.collectionGoalAmount,
                                  targetClientsCount: member.targetClientsCount,
                                  goalDueDate: member.goalDueDate,
                                  teamId: team.id,
                                })
                              }
                              leftIcon={<Target className="h-3.5 w-3.5" />}
                            >
                              Meta
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <TeamFormModal open={formOpen} onClose={() => setFormOpen(false)} team={editingTeam} />

      <CollectorGoalModal
        open={Boolean(goalTarget)}
        onClose={() => setGoalTarget(null)}
        target={goalTarget}
      />

      <ConfirmDialog
        open={Boolean(archivingTeam)}
        onClose={() => setArchivingTeam(null)}
        onConfirm={() => void handleConfirmArchive()}
        isLoading={archiveMutation.isPending}
        title="Archivar equipo"
        description={`¿Confirmas archivar el equipo "${archivingTeam?.name ?? ''}"? Sus gestores permanecerán activos pero sin equipo asignado.`}
        confirmLabel="Archivar equipo"
      />
    </div>
  );
}
