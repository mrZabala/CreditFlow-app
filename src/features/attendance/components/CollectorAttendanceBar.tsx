import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Coffee,
  LogOut,
  PauseCircle,
  Play,
  Timer,
  Utensils,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppRoles } from '@/config/permissions';
import { isApiError } from '@/lib/errorNormalizer';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/forms/FormFields';
import { Modal } from '@/components/modals/Modal';
import { useAuth } from '@/features/auth/AuthContext';
import {
  useClockIn,
  useClockOut,
  useEndBreak,
  useMyAttendanceStatus,
  useStartBreak,
} from '@/features/attendance/hooks';
import { AttendanceBreakType, BREAK_TYPE_LABELS } from '@/features/attendance/types';

function parseUtcMs(iso: string): number {
  const normalized = /([zZ]|[+-]\d{2}:?\d{2})$/.test(iso) ? iso : `${iso}Z`;
  return new Date(normalized).getTime();
}

function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function CollectorAttendanceBar() {
  const { user, logout } = useAuth();
  const isCollector = user?.role === AppRoles.Collector;

  const statusQuery = useMyAttendanceStatus(isCollector);
  const clockInMutation = useClockIn();
  const clockOutMutation = useClockOut();
  const startBreakMutation = useStartBreak();
  const endBreakMutation = useEndBreak();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [reasonModal, setReasonModal] = useState<{
    mode: 'break' | 'clockout';
    breakType?: AttendanceBreakType;
    title: string;
    placeholder: string;
  } | null>(null);
  const [reasonText, setReasonText] = useState('');

  useEffect(() => {
    if (!isCollector) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isCollector]);

  if (!isCollector) return null;
  const data = statusQuery.data;
  if (!data) return null;

  // Synchronize against server UTC clock so F5/reload never resets the timer
  const serverDriftMs = statusQuery.dataUpdatedAt
    ? parseUtcMs(data.serverUtcNow) - statusQuery.dataUpdatedAt
    : 0;
  const syncedNowMs = nowMs + serverDriftMs;

  const activeBreakSeconds = data.activeBreak
    ? Math.max(0, Math.floor((syncedNowMs - parseUtcMs(data.activeBreak.startedAt)) / 1000))
    : 0;

  const effectiveWorkSeconds = data.isClockedIn && data.clockInAt
    ? Math.max(
        0,
        Math.floor((syncedNowMs - parseUtcMs(data.clockInAt)) / 1000) -
          data.completedBreakSeconds -
          activeBreakSeconds,
      )
    : data.effectiveWorkSeconds;

  const handleClockIn = async () => {
    try {
      const res = await clockInMutation.mutateAsync();
      if (res.lateMinutes > 0) {
        toast.warning(`Jornada iniciada con ${res.lateMinutes} min de tardanza.`);
      } else {
        toast.success('Jornada iniciada. ¡Buen turno!');
      }
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo iniciar la jornada.');
    }
  };

  const handleQuickBreak = async (type: AttendanceBreakType) => {
    if (type === AttendanceBreakType.TechnicalIssue || type === AttendanceBreakType.Other) {
      setReasonText('');
      setReasonModal({
        mode: 'break',
        breakType: type,
        title:
          type === AttendanceBreakType.TechnicalIssue
            ? 'Reportar Problema Técnico / Sistema'
            : 'Registrar Otra Interrupción',
        placeholder:
          type === AttendanceBreakType.TechnicalIssue
            ? 'Ej. Se fue el internet, PC lenta, error en plataforma...'
            : 'Describe brevemente el motivo de la pausa...',
      });
      return;
    }

    try {
      await startBreakMutation.mutateAsync({ type });
      toast.info(`Estado cambiado a: ${BREAK_TYPE_LABELS[type]}`);
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo iniciar la pausa.');
    }
  };

  const handleEndBreak = async () => {
    try {
      await endBreakMutation.mutateAsync();
      toast.success('¡De vuelta en tu puesto! Jornada reanudada.');
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo reanudar el trabajo.');
    }
  };

  const handleOpenClockOut = () => {
    setReasonText('');
    setReasonModal({
      mode: 'clockout',
      title: 'Finalizar Jornada / Me retiro',
      placeholder: 'Motivo (obligatorio si te retiras antes de tu hora de salida)...',
    });
  };

  const handleSubmitReasonModal = async () => {
    if (!reasonModal) return;
    if (reasonModal.mode === 'break' && reasonModal.breakType) {
      if (reasonText.trim().length < 3) {
        toast.error('Debes escribir un motivo breve (mínimo 3 caracteres).');
        return;
      }
      try {
        await startBreakMutation.mutateAsync({
          type: reasonModal.breakType,
          justificationNote: reasonText.trim(),
        });
        toast.info(`Pausa iniciada: ${BREAK_TYPE_LABELS[reasonModal.breakType]}`);
        setReasonModal(null);
      } catch (error) {
        toast.error(isApiError(error) ? error.message : 'No se pudo iniciar la pausa.');
      }
    } else {
      try {
        await clockOutMutation.mutateAsync(reasonText.trim() || undefined);
        toast.success('Jornada finalizada correctamente.');
        setReasonModal(null);
      } catch (error) {
        toast.error(isApiError(error) ? error.message : 'No se pudo finalizar la jornada.');
      }
    }
  };

  const activeBreakAllowedSec = (data.activeBreak?.allowedMinutes ?? 0) * 60;
  const isBreakExceeded = activeBreakAllowedSec > 0 && activeBreakSeconds > activeBreakAllowedSec;

  return (
    <>
      {/* 1. Persistent Top Operational Status Bar */}
      <div className="border-b border-slate-200/80 bg-[#092B59] px-4 py-2 text-white dark:border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Timer className="h-4 w-4 text-[#60A5FA]" />
              {data.hasActiveBreak && data.activeBreak
                ? `En ${BREAK_TYPE_LABELS[data.activeBreak.type]}`
                : data.isClockedIn
                  ? 'En gestión / Trabajando'
                  : 'Fuera de turno'}
            </span>
            <span className="rounded-md bg-white/15 px-2 py-0.5 font-mono text-sm font-bold tabular-nums">
              {formatTimer(data.hasActiveBreak ? activeBreakSeconds : effectiveWorkSeconds)}
            </span>
            <span className="hidden text-blue-200/80 md:inline">
              Horario: {data.schedule.startTime}–{data.schedule.endTime} (Almuerzo{' '}
              {data.schedule.lunchDurationMinutes}m)
            </span>
            {data.lateMinutes > 0 && (
              <Badge tone="warning">Tardanza: {data.lateMinutes}m</Badge>
            )}
          </div>

          {data.isClockedIn && !data.hasActiveBreak && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleQuickBreak(AttendanceBreakType.Bathroom)}
                disabled={startBreakMutation.isPending}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 font-semibold hover:bg-white/20 cursor-pointer"
              >
                <Coffee className="h-3.5 w-3.5" />
                Ir al baño
              </button>
              <button
                type="button"
                onClick={() => void handleQuickBreak(AttendanceBreakType.Lunch)}
                disabled={startBreakMutation.isPending}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 font-semibold hover:bg-white/20 cursor-pointer"
              >
                <Utensils className="h-3.5 w-3.5" />
                Almuerzo
              </button>
              <button
                type="button"
                onClick={() => void handleQuickBreak(AttendanceBreakType.TechnicalIssue)}
                disabled={startBreakMutation.isPending}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-500/25 px-2.5 py-1 font-semibold text-amber-200 hover:bg-amber-500/35 cursor-pointer"
              >
                <Wrench className="h-3.5 w-3.5" />
                Problema técnico
              </button>
              <button
                type="button"
                onClick={() => void handleQuickBreak(AttendanceBreakType.Other)}
                disabled={startBreakMutation.isPending}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 font-semibold hover:bg-white/20 cursor-pointer"
              >
                <PauseCircle className="h-3.5 w-3.5" />
                Otra pausa
              </button>
              <button
                type="button"
                onClick={handleOpenClockOut}
                disabled={clockOutMutation.isPending}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-600/80 px-2.5 py-1 font-semibold text-white hover:bg-rose-600 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Finalizar Jornada
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. Mandatory Clock-In Blocking Gate (Collector cannot work before Clock-In) */}
      {!data.isClockedIn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#092B59]/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white p-6 text-center shadow-2xl dark:bg-slate-900 space-y-5">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3FC] text-[#092B59] dark:bg-[#2583EB]/20 dark:text-[#60A5FA]">
              <Timer className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl font-extrabold text-[#092B59] dark:text-white">
                {data.isClockedOut
                  ? 'Jornada Finalizada Hoy'
                  : `Hola, ${user?.fullName ?? 'Gestor'}`}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {data.isClockedOut
                  ? 'Tu jornada de hoy fue cerrada. Si necesitas retomar operaciones, inicia un nuevo registro de entrada.'
                  : `Tu horario asignado es ${data.schedule.startTime} – ${data.schedule.endTime} (tolerancia ${data.schedule.gracePeriodMinutes} min). Presiona el botón para registrar tu entrada y desbloquear tu cartera.`}
              </p>
            </div>
            {data.preRegisteredLateArrival && (
              <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                Aviso registrado por supervisor: <strong>{data.lateNoticeReason}</strong>
              </div>
            )}
            <div className="flex flex-col gap-2">
              <Button
                size="lg"
                className="w-full"
                onClick={() => void handleClockIn()}
                isLoading={clockInMutation.isPending}
                leftIcon={<Play className="h-4 w-4" />}
              >
                Iniciar Jornada / Estoy en mi puesto
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void logout()}
                className="w-full text-slate-500"
              >
                Cerrar sesión
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Mandatory Active Break Blocking Overlay */}
      {data.isClockedIn && data.hasActiveBreak && data.activeBreak && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-5">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
              <PauseCircle className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <Badge tone={isBreakExceeded ? 'danger' : 'warning'}>
                Pausa activa · {BREAK_TYPE_LABELS[data.activeBreak.type]}
              </Badge>
              <p
                className={`mt-2 font-mono text-4xl font-extrabold tabular-nums ${
                  isBreakExceeded ? 'text-[#CE1126]' : 'text-[#092B59] dark:text-white'
                }`}
              >
                {formatTimer(activeBreakSeconds)}
              </p>
              {data.activeBreak.allowedMinutes > 0 && (
                <p className="text-xs text-slate-500">
                  Tiempo permitido: <strong>{data.activeBreak.allowedMinutes} min</strong>
                  {isBreakExceeded && (
                    <span className="ml-1 font-semibold text-[#CE1126]">· Tiempo excedido</span>
                  )}
                </p>
              )}
              {data.activeBreak.justificationNote && (
                <p className="pt-1 text-xs text-slate-600 dark:text-slate-300">
                  Motivo: {data.activeBreak.justificationNote}
                </p>
              )}
            </div>
            {isBreakExceeded && (
              <div className="flex items-center justify-center gap-2 rounded-xl bg-rose-50 p-2.5 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>El exceso de tiempo quedará registrado para revisión del Supervisor.</span>
              </div>
            )}
            <Button
              size="lg"
              className="w-full"
              onClick={() => void handleEndBreak()}
              isLoading={endBreakMutation.isPending}
              leftIcon={<Play className="h-4 w-4" />}
            >
              Volver a mi puesto / Reanudar trabajo
            </Button>
          </div>
        </div>
      )}

      {/* 4. Reason Modal for TechnicalIssue / Other / Early Clock-Out */}
      <Modal
        open={Boolean(reasonModal)}
        onClose={() => setReasonModal(null)}
        title={reasonModal?.title ?? ''}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setReasonModal(null)}>
              Cancelar
            </Button>
            <Button
              onClick={() => void handleSubmitReasonModal()}
              isLoading={startBreakMutation.isPending || clockOutMutation.isPending}
            >
              Confirmar
            </Button>
          </>
        }
      >
        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
            Motivo / Comentario
          </label>
          <Input
            placeholder={reasonModal?.placeholder}
            value={reasonText}
            onChange={(e) => setReasonText(e.target.value)}
            autoFocus
          />
        </div>
      </Modal>
    </>
  );
}
