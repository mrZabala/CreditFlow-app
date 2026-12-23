import { apiClient } from '@/lib/axios';
import type {
  AgentScheduleDto,
  AttendanceBreakType,
  AttendanceSummaryReportDto,
  LiveAgentAttendanceDto,
  MyAttendanceStatusDto,
  RegisterAttendanceNoticeRequestDto,
  UpsertAgentScheduleRequestDto,
} from '@/features/attendance/types';

export const attendanceApi = {
  getMyStatus: async (signal?: AbortSignal): Promise<MyAttendanceStatusDto> => {
    const { data } = await apiClient.get<MyAttendanceStatusDto>('/attendance/my-status', {
      signal,
    });
    return data;
  },

  clockIn: async (): Promise<MyAttendanceStatusDto> => {
    const { data } = await apiClient.post<MyAttendanceStatusDto>('/attendance/clock-in');
    return data;
  },

  clockOut: async (reason?: string): Promise<MyAttendanceStatusDto> => {
    const { data } = await apiClient.post<MyAttendanceStatusDto>('/attendance/clock-out', {
      reason: reason || null,
    });
    return data;
  },

  startBreak: async (
    type: AttendanceBreakType,
    justificationNote?: string,
  ): Promise<MyAttendanceStatusDto> => {
    const { data } = await apiClient.post<MyAttendanceStatusDto>('/attendance/breaks/start', {
      type,
      justificationNote: justificationNote || null,
    });
    return data;
  },

  endBreak: async (): Promise<MyAttendanceStatusDto> => {
    const { data } = await apiClient.post<MyAttendanceStatusDto>('/attendance/breaks/end');
    return data;
  },

  // Supervisor WFM
  getSchedules: async (signal?: AbortSignal): Promise<AgentScheduleDto[]> => {
    const { data } = await apiClient.get<AgentScheduleDto[]>('/attendance/schedules', { signal });
    return data;
  },

  upsertSchedule: async (
    userId: number,
    payload: UpsertAgentScheduleRequestDto,
  ): Promise<AgentScheduleDto> => {
    const { data } = await apiClient.put<AgentScheduleDto>(
      `/attendance/schedules/${userId}`,
      payload,
    );
    return data;
  },

  getLiveMonitor: async (signal?: AbortSignal): Promise<LiveAgentAttendanceDto[]> => {
    const { data } = await apiClient.get<LiveAgentAttendanceDto[]>('/attendance/live', { signal });
    return data;
  },

  registerNotice: async (payload: RegisterAttendanceNoticeRequestDto): Promise<void> => {
    await apiClient.post('/attendance/notices', payload);
  },

  getSummary: async (
    period: 'day' | 'week' | 'month' = 'day',
    signal?: AbortSignal,
  ): Promise<AttendanceSummaryReportDto> => {
    const { data } = await apiClient.get<AttendanceSummaryReportDto>('/attendance/summary', {
      params: { period },
      signal,
    });
    return data;
  },

  justifyBreak: async (breakId: number, note?: string): Promise<void> => {
    await apiClient.post(`/attendance/breaks/${breakId}/justify`, null, {
      params: note ? { note } : undefined,
    });
  },

  justifyLate: async (logId: number, note?: string): Promise<void> => {
    await apiClient.post(`/attendance/logs/${logId}/justify-late`, null, {
      params: note ? { note } : undefined,
    });
  },
};
