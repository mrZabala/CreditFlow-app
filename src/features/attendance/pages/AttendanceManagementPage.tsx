import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  RefreshCw,
  Save,
  UserCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { isApiError } from '@/lib/errorNormalizer';
import { formatDate, formatDateTime, toDateInputValue } from '@/utils/formatters';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import { EmptyState, PageHeader, TableSkeleton } from '@/components/common/States';
import { FormField, Input, Select } from '@/components/forms/FormFields';
import {
  useAttendanceSchedules,
  useAttendanceSummary,
  useJustifyBreak,
  useJustifyLate,
  useLiveAttendanceMonitor,
  useRegisterAttendanceNotice,
  useUpsertAgentSchedule,
} from '@/features/attendance/hooks';
import {
  BREAK_TYPE_LABELS,
  type AgentScheduleDto,
} from '@/features/attendance/types';
import { useLiveTeamBoard } from '@/features/bpo/hooks';
import { AGENT_LIVE_STATUS_LABELS, AGENT_SPECIALTY_LABELS, AgentLiveStatus } from '@/types/enums';

function formatElapsed(startedAtIso: string, nowMs: number): string {
  const normalized = /([zZ]|[+-]\d{2}:?\d{2})$/.test(startedAtIso)
    ? startedAtIso
    : `${startedAtIso}Z`;
  const sec = Math.max(0, Math.floor((nowMs - new Date(normalized).getTime()) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function AttendanceManagementPage() {
  const [tab, setTab] = useState<'live' | 'summary' | 'schedules' | 'notices'>('live');
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('day');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const liveQuery = useLiveAttendanceMonitor(tab === 'live');
  const liveBoardQuery = useLiveTeamBoard(tab === 'live');
  const summaryQuery = useAttendanceSummary(period, tab === 'summary');
  const schedulesQuery = useAttendanceSchedules(tab === 'schedules' || tab === 'notices');

  const upsertScheduleMutation = useUpsertAgentSchedule();
  const registerNoticeMutation = useRegisterAttendanceNotice();
  const justifyBreakMutation = useJustifyBreak();
  const justifyLateMutation = useJustifyLate();

  // Schedule inline edits state
  const [draftSchedules, setDraftSchedules] = useState<Record<number, AgentScheduleDto>>({});

  // Notice form state
  const [noticeUserId, setNoticeUserId] = useState<number>(0);
  const [noticeType, setNoticeType] = useState<'late' | 'early'>('late');
  const [noticeDate, setNoticeDate] = useState(toDateInputValue());
  const [noticeTime, setNoticeTime] = useState('09:30');
  const [noticeReason, setNoticeReason] = useState('');

  useEffect(() => {
    if (tab !== 'live') return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [tab]);

  useEffect(() => {
    if (!schedulesQuery.data) return;
    const map: Record<number, AgentScheduleDto> = {};
    schedulesQuery.data.forEach((s) => {
      map[s.userId] = { ...s };
    });
    setDraftSchedules(map);
  }, [schedulesQuery.data]);

  const handleSaveSchedule = async (userId: number) => {
    const draft = draftSchedules[userId];
    if (!draft) return;
    try {
      await upsertScheduleMutation.mutateAsync({
        userId,
        payload: {
          startTime: draft.startTime,
          lunchStartTime: draft.lunchStartTime,
          lunchDurationMinutes: Number(draft.lunchDurationMinutes),
          endTime: draft.endTime,
          gracePeriodMinutes: Number(draft.gracePeriodMinutes),
          timeZoneOffsetMinutes: draft.timeZoneOffsetMinutes ?? -240,
        },
      });
      toast.success(`Horario guardado para ${draft.fullName}.`);
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo guardar el horario.');
    }
  };

  const handleRegisterNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeUserId || noticeReason.trim().length < 3) {
      toast.error('Selecciona un agente e indica el motivo de la novedad.');
      return;
    }
    try {
      await registerNoticeMutation.mutateAsync({
        userId: noticeUserId,
        workDate: `${noticeDate}T00:00:00Z`,
        isLateArrival: noticeType === 'late',
        expectedTime: noticeTime || null,
        reason: noticeReason.trim(),
      });
      toast.success('Novedad registrada y justificada para el agente.');
      setNoticeReason('');
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo registrar la novedad.');
    }
  };

  const handleJustify = async (kind: string, id: number) => {
    try {
      if (kind === 'Late') {
        await justifyLateMutation.mutateAsync({ logId: id });
      } else {
        await justifyBreakMutation.mutateAsync({ breakId: id });
      }
      toast.success('Registro aprobado / justificado en auditoría.');
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo justificar el registro.');
    }
  };

  const liveAgents = liveQuery.data ?? [];
  const summary = summaryQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Control de Asistencia, Horarios y Pausas (WFM)"
        description="Monitor en vivo de agentes de tu empresa, acumulados de tardanzas e interrupciones, horarios con tolerancia y registro de novedades."
        actions={
          <Button
            variant="outline"
            onClick={() => {
              void liveQuery.refetch();
              void summaryQuery.refetch();
              void schedulesQuery.refetch();
            }}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            Actualizar
          </Button>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: 'live' as const, label: 'Monitor en Vivo', icon: Users },
          { id: 'summary' as const, label: 'Acumulados y Aprobaciones', icon: Clock },
          { id: 'schedules' as const, label: 'Horarios y Tolerancia', icon: CalendarClock },
          { id: 'notices' as const, label: 'Registrar Novedades', icon: AlertTriangle },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                tab === item.id
                  ? 'bg-[#092B59] text-white dark:bg-[#2583EB]'
                  : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* 1. LIVE MONITOR */}
      {tab === 'live' && (
        <div className="space-y-6">
          {/* Tablero de Estados Operativos en Tiempo Real */}
          {(liveBoardQuery.data?.length ?? 0) > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Estados Operativos en Vivo ({liveBoardQuery.data?.length ?? 0} usuarios)
                </h2>
                <span className="text-[11px] text-slate-400">Actualización automática cada 30s</span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {(liveBoardQuery.data ?? []).map((member) => (
                  <div
                    key={member.userId}
                    className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{member.fullName}</p>
                      <p className="text-[11px] text-slate-400">
                        {AGENT_SPECIALTY_LABELS[member.specialty]}
                        {member.teamName ? ` · ${member.teamName}` : ''}
                      </p>
                    </div>
                    <Badge
                      tone={
                        member.liveStatus === AgentLiveStatus.Available
                          ? 'success'
                          : member.liveStatus === AgentLiveStatus.InManagement
                            ? 'info'
                            : member.liveStatus === AgentLiveStatus.OnBreak
                              ? 'warning'
                              : 'neutral'
                      }
                    >
                      {AGENT_LIVE_STATUS_LABELS[member.liveStatus]}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {liveQuery.isLoading ? (
            <TableSkeleton rows={4} columns={4} />
          ) : liveAgents.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="No hay agentes (Collector) activos en tu empresa"
              description="Crea agentes en el módulo Usuarios para monitorear su jornada aquí."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {liveAgents.map((agent) => {
                const stateBadge =
                  agent.liveState === 'Working'
                    ? { tone: 'success' as const, label: 'En línea · Trabajando' }
                    : agent.liveState === 'OnBreak'
                      ? {
                          tone: 'warning' as const,
                          label: `En ${agent.activeBreak ? BREAK_TYPE_LABELS[agent.activeBreak.type] : 'Pausa'}`,
                        }
                      : agent.liveState === 'LateNotClockedIn'
                        ? { tone: 'danger' as const, label: 'Tardando en entrar' }
                        : agent.liveState === 'ClockedOut'
                          ? { tone: 'neutral' as const, label: 'Jornada finalizada' }
                          : { tone: 'neutral' as const, label: 'Fuera de turno' };

                return (
                  <Card key={agent.userId}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{agent.fullName}</p>
                        <p className="text-xs text-slate-500">
                          @{agent.username} {agent.teamName ? `· ${agent.teamName}` : ''}
                        </p>
                      </div>
                      <Badge tone={stateBadge.tone}>{stateBadge.label}</Badge>
                    </div>

                    <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Horario:</span>
                        <span className="font-medium">
                          {agent.scheduleStartTime}–{agent.scheduleEndTime} (tol.{' '}
                          {agent.gracePeriodMinutes}m)
                        </span>
                      </div>
                      {agent.clockInAt && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">Entrada real:</span>
                          <span className="font-mono font-semibold">
                            {formatDateTime(agent.clockInAt)}
                          </span>
                        </div>
                      )}
                      {agent.liveState === 'OnBreak' && agent.activeBreak && (
                        <div className="flex justify-between text-amber-700 dark:text-amber-300 font-semibold">
                          <span>Cronómetro pausa:</span>
                          <span className="font-mono">
                            {formatElapsed(agent.activeBreak.startedAt, nowMs)}
                          </span>
                        </div>
                      )}
                      {agent.lateMinutes > 0 && (
                        <div className="flex justify-between text-rose-600 font-semibold">
                          <span>Tardanza hoy:</span>
                          <span>{agent.lateMinutes} min</span>
                        </div>
                      )}
                      {agent.preRegisteredLateArrival && (
                        <p className="rounded-lg bg-amber-50 px-2 py-1 text-[11px] text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                          Aviso tardanza: {agent.lateNoticeReason}
                        </p>
                      )}
                      {agent.preRegisteredEarlyExit && (
                        <p className="rounded-lg bg-sky-50 px-2 py-1 text-[11px] text-sky-800 dark:bg-sky-950/40 dark:text-sky-200">
                          Permiso salida: {agent.earlyExitReason}
                        </p>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. SUMMARY & APPROVALS */}
      {tab === 'summary' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {(
                [
                  { id: 'day', label: 'Hoy' },
                  { id: 'week', label: 'Últimos 7 días' },
                  { id: 'month', label: 'Mes actual' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriod(p.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    period === p.id
                      ? 'bg-[#2583EB] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {summary && (
              <p className="text-xs text-slate-500">
                Período: {formatDate(summary.fromDate)} — {formatDate(summary.toDate)}
              </p>
            )}
          </div>

          {summaryQuery.isLoading ? (
            <TableSkeleton rows={5} columns={8} />
          ) : (
            <>
              <Card padding={false} className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
                    <thead className="bg-slate-50/80 dark:bg-slate-950/60">
                      <tr>
                        <th className="px-4 py-3 text-left font-semibold text-slate-500">Agente</th>
                        <th className="px-3 py-3 text-right font-semibold text-slate-500">Días</th>
                        <th className="px-3 py-3 text-right font-semibold text-slate-500">
                          Tardanza (m)
                        </th>
                        <th className="px-3 py-3 text-right font-semibold text-slate-500">
                          Almuerzo / Exc.
                        </th>
                        <th className="px-3 py-3 text-right font-semibold text-slate-500">
                          Baño (m)
                        </th>
                        <th className="px-3 py-3 text-right font-semibold text-slate-500">
                          Técnico (m)
                        </th>
                        <th className="px-3 py-3 text-right font-semibold text-slate-500">
                          Justif. / No Justif.
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums dark:divide-slate-800">
                      {(summary?.agents ?? []).map((row) => (
                        <tr key={row.userId}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {row.fullName}
                            </p>
                            <p className="text-[11px] text-slate-400">@{row.username}</p>
                          </td>
                          <td className="px-3 py-3 text-right font-semibold">{row.daysWorked}</td>
                          <td className="px-3 py-3 text-right">
                            <span
                              className={
                                row.unjustifiedLateMinutes > 0
                                  ? 'font-bold text-rose-600'
                                  : 'text-slate-600 dark:text-slate-300'
                              }
                            >
                              {row.totalLateMinutes}m
                            </span>
                          </td>
                          <td className="px-3 py-3 text-right">
                            {row.lunchMinutes}m
                            {row.lunchExcessMinutes > 0 && (
                              <span className="ml-1 font-bold text-rose-600">
                                (+{row.lunchExcessMinutes}m)
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right">{row.bathroomMinutes}m</td>
                          <td className="px-3 py-3 text-right">{row.technicalIssueMinutes}m</td>
                          <td className="px-3 py-3 text-right">
                            <span className="text-emerald-600 font-semibold">
                              {row.justifiedBreakMinutes}m
                            </span>{' '}
                            /{' '}
                            <span className="text-amber-600 font-semibold">
                              {row.unjustifiedBreakMinutes}m
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              <Card>
                <CardHeader
                  title={`Tardanzas e Interrupciones Pendientes de Revisión (${summary?.pendingReviews.length ?? 0})`}
                  description="Aprueba o justifica en un clic con registro automático en la bitácora de auditoría"
                />
                {(summary?.pendingReviews.length ?? 0) === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-500">
                    No hay tardanzas ni interrupciones pendientes de justificación.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                    {summary!.pendingReviews.map((item) => (
                      <div
                        key={`${item.kind}-${item.id}`}
                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                      >
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {item.fullName} · <Badge tone="warning">{item.category}</Badge>
                          </p>
                          <p className="mt-0.5 text-slate-500">
                            {formatDateTime(item.date)} · Duración: <strong>{item.minutes}m</strong>
                            {item.excessMinutes > 0 ? ` (Exceso: ${item.excessMinutes}m)` : ''}
                            {item.note ? ` · "${item.note}"` : ''}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => void handleJustify(item.kind, item.id)}
                          isLoading={justifyBreakMutation.isPending || justifyLateMutation.isPending}
                          leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                        >
                          Aprobar / Justificar
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      )}

      {/* 3. SCHEDULES */}
      {tab === 'schedules' && (
        <Card padding={false} className="overflow-hidden">
          {schedulesQuery.isLoading ? (
            <div className="p-4">
              <TableSkeleton rows={4} columns={6} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
                <thead className="bg-slate-50/80 dark:bg-slate-950/60">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold text-slate-500">Agente</th>
                    <th className="px-3 py-3 text-left font-semibold text-slate-500">Entrada</th>
                    <th className="px-3 py-3 text-left font-semibold text-slate-500">Almuerzo</th>
                    <th className="px-3 py-3 text-left font-semibold text-slate-500">
                      Dur. Alm (m)
                    </th>
                    <th className="px-3 py-3 text-left font-semibold text-slate-500">Salida</th>
                    <th className="px-3 py-3 text-left font-semibold text-slate-500">
                      Tolerancia (m)
                    </th>
                    <th className="px-4 py-3 text-right font-semibold text-slate-500">Guardar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {Object.values(draftSchedules).map((row) => (
                    <tr key={row.userId}>
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {row.fullName}
                        </p>
                        <p className="text-[11px] text-slate-400">@{row.username}</p>
                      </td>
                      <td className="px-3 py-2.5">
                        <Input
                          type="time"
                          value={row.startTime}
                          onChange={(e) =>
                            setDraftSchedules((prev) => ({
                              ...prev,
                              [row.userId]: { ...row, startTime: e.target.value },
                            }))
                          }
                          className="w-28"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <Input
                          type="time"
                          value={row.lunchStartTime}
                          onChange={(e) =>
                            setDraftSchedules((prev) => ({
                              ...prev,
                              [row.userId]: { ...row, lunchStartTime: e.target.value },
                            }))
                          }
                          className="w-28"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <Input
                          type="number"
                          min={15}
                          max={180}
                          value={row.lunchDurationMinutes}
                          onChange={(e) =>
                            setDraftSchedules((prev) => ({
                              ...prev,
                              [row.userId]: {
                                ...row,
                                lunchDurationMinutes: Number(e.target.value),
                              },
                            }))
                          }
                          className="w-20"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <Input
                          type="time"
                          value={row.endTime}
                          onChange={(e) =>
                            setDraftSchedules((prev) => ({
                              ...prev,
                              [row.userId]: { ...row, endTime: e.target.value },
                            }))
                          }
                          className="w-28"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <Input
                          type="number"
                          min={0}
                          max={60}
                          value={row.gracePeriodMinutes}
                          onChange={(e) =>
                            setDraftSchedules((prev) => ({
                              ...prev,
                              [row.userId]: {
                                ...row,
                                gracePeriodMinutes: Number(e.target.value),
                              },
                            }))
                          }
                          className="w-20"
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Button
                          size="sm"
                          onClick={() => void handleSaveSchedule(row.userId)}
                          isLoading={upsertScheduleMutation.isPending}
                          leftIcon={<Save className="h-3.5 w-3.5" />}
                        >
                          Guardar
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* 4. PRE-REGISTER NOTICES */}
      {tab === 'notices' && (
        <Card>
          <CardHeader
            title="Pre-registrar Aviso / Permiso de Jornada"
            description="Registra cuando un agente avisó que llegará tarde o que tiene permiso para retirarse temprano"
          />
          <form onSubmit={handleRegisterNotice} className="grid gap-4 sm:grid-cols-2">
            <FormField id="notice-user" label="Agente (Collector)" required>
              <Select
                id="notice-user"
                value={noticeUserId}
                onChange={(e) => setNoticeUserId(Number(e.target.value))}
              >
                <option value={0}>Selecciona un agente...</option>
                {(schedulesQuery.data ?? []).map((a) => (
                  <option key={a.userId} value={a.userId}>
                    {a.fullName} (@{a.username})
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField id="notice-type" label="Tipo de novedad" required>
              <Select
                id="notice-type"
                value={noticeType}
                onChange={(e) => setNoticeType(e.target.value as 'late' | 'early')}
              >
                <option value="late">Llegará tarde (tardanza justificada)</option>
                <option value="early">Se retira temprano (salida autorizada)</option>
              </Select>
            </FormField>

            <FormField id="notice-date" label="Fecha" required>
              <Input
                id="notice-date"
                type="date"
                value={noticeDate}
                onChange={(e) => setNoticeDate(e.target.value)}
              />
            </FormField>

            <FormField
              id="notice-time"
              label={noticeType === 'late' ? 'Hora estimada de llegada' : 'Hora autorizada de salida'}
            >
              <Input
                id="notice-time"
                type="time"
                value={noticeTime}
                onChange={(e) => setNoticeTime(e.target.value)}
              />
            </FormField>

            <div className="sm:col-span-2">
              <FormField id="notice-reason" label="Motivo / Justificación" required>
                <Input
                  id="notice-reason"
                  placeholder="Ej. Cita médica autorizada, diligencia personal..."
                  value={noticeReason}
                  onChange={(e) => setNoticeReason(e.target.value)}
                />
              </FormField>
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <Button
                type="submit"
                isLoading={registerNoticeMutation.isPending}
                leftIcon={<UserCheck className="h-4 w-4" />}
              >
                Registrar novedad
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
