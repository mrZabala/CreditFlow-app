import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { attendanceApi } from '@/features/attendance/api';
import type {
  AttendanceBreakType,
  RegisterAttendanceNoticeRequestDto,
  UpsertAgentScheduleRequestDto,
} from '@/features/attendance/types';

export const attendanceKeys = {
  all: ['attendance'] as const,
  myStatus: () => [...attendanceKeys.all, 'my-status'] as const,
  schedules: () => [...attendanceKeys.all, 'schedules'] as const,
  live: () => [...attendanceKeys.all, 'live'] as const,
  summary: (period: string) => [...attendanceKeys.all, 'summary', period] as const,
};

export function useMyAttendanceStatus(enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.myStatus(),
    queryFn: ({ signal }) => attendanceApi.getMyStatus(signal),
    enabled,
    refetchInterval: enabled ? 30_000 : false,
  });
}

export function useClockIn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => attendanceApi.clockIn(),
    onSuccess: (data) => {
      qc.setQueryData(attendanceKeys.myStatus(), data);
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });
}

export function useClockOut() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reason?: string) => attendanceApi.clockOut(reason),
    onSuccess: (data) => {
      qc.setQueryData(attendanceKeys.myStatus(), data);
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });
}

export function useStartBreak() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      type,
      justificationNote,
    }: {
      type: AttendanceBreakType;
      justificationNote?: string;
    }) => attendanceApi.startBreak(type, justificationNote),
    onSuccess: (data) => {
      qc.setQueryData(attendanceKeys.myStatus(), data);
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });
}

export function useEndBreak() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => attendanceApi.endBreak(),
    onSuccess: (data) => {
      qc.setQueryData(attendanceKeys.myStatus(), data);
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });
}

export function useAttendanceSchedules(enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.schedules(),
    queryFn: ({ signal }) => attendanceApi.getSchedules(signal),
    enabled,
  });
}

export function useUpsertAgentSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      userId,
      payload,
    }: {
      userId: number;
      payload: UpsertAgentScheduleRequestDto;
    }) => attendanceApi.upsertSchedule(userId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });
}

export function useLiveAttendanceMonitor(enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.live(),
    queryFn: ({ signal }) => attendanceApi.getLiveMonitor(signal),
    enabled,
    refetchInterval: enabled ? 15_000 : false,
  });
}

export function useRegisterAttendanceNotice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: RegisterAttendanceNoticeRequestDto) =>
      attendanceApi.registerNotice(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });
}

export function useAttendanceSummary(period: 'day' | 'week' | 'month', enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.summary(period),
    queryFn: ({ signal }) => attendanceApi.getSummary(period, signal),
    enabled,
  });
}

export function useJustifyBreak() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ breakId, note }: { breakId: number; note?: string }) =>
      attendanceApi.justifyBreak(breakId, note),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });
}

export function useJustifyLate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ logId, note }: { logId: number; note?: string }) =>
      attendanceApi.justifyLate(logId, note),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });
}
