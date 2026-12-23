export enum AttendanceStatus {
  Working = 1,
  OnTime = 2,
  Late = 3,
  ExcusedLate = 4,
  EarlyExit = 5,
  Absent = 6,
}

export enum AttendanceBreakType {
  Lunch = 1,
  Bathroom = 2,
  Personal = 3,
  Meeting = 4,
  TechnicalIssue = 5,
  Other = 6,
}

export const BREAK_TYPE_LABELS: Record<AttendanceBreakType, string> = {
  [AttendanceBreakType.Lunch]: 'Almuerzo',
  [AttendanceBreakType.Bathroom]: 'Baño',
  [AttendanceBreakType.Personal]: 'Personal',
  [AttendanceBreakType.Meeting]: 'Reunión',
  [AttendanceBreakType.TechnicalIssue]: 'Problema Técnico',
  [AttendanceBreakType.Other]: 'Otra Interrupción',
};

export interface AgentScheduleDto {
  id: number;
  userId: number;
  fullName: string;
  username: string;
  teamName?: string | null;
  dayOfWeek?: number | null;
  startTime: string;
  lunchStartTime: string;
  lunchDurationMinutes: number;
  endTime: string;
  gracePeriodMinutes: number;
  timeZoneOffsetMinutes: number;
}

export interface UpsertAgentScheduleRequestDto {
  dayOfWeek?: number | null;
  startTime: string;
  lunchStartTime: string;
  lunchDurationMinutes: number;
  endTime: string;
  gracePeriodMinutes: number;
  timeZoneOffsetMinutes: number;
}

export interface AttendanceBreakDto {
  id: number;
  attendanceLogId: number;
  type: AttendanceBreakType;
  startedAt: string;
  endedAt?: string | null;
  durationSeconds: number;
  allowedMinutes: number;
  excessMinutes: number;
  isJustified: boolean;
  justificationNote?: string | null;
  approvedAt?: string | null;
}

export interface MyAttendanceStatusDto {
  serverUtcNow: string;
  workDate: string;
  attendanceLogId?: number | null;
  isClockedIn: boolean;
  isClockedOut: boolean;
  clockInAt?: string | null;
  clockOutAt?: string | null;
  lateMinutes: number;
  earlyDepartureMinutes: number;
  status?: AttendanceStatus | null;
  hasActiveBreak: boolean;
  activeBreak?: AttendanceBreakDto | null;
  completedBreakSeconds: number;
  effectiveWorkSeconds: number;
  preRegisteredLateArrival: boolean;
  lateNoticeReason?: string | null;
  preRegisteredEarlyExit: boolean;
  authorizedEarlyExitTime?: string | null;
  earlyExitReason?: string | null;
  schedule: AgentScheduleDto;
  todayBreaks: AttendanceBreakDto[];
}

export interface LiveAgentAttendanceDto {
  userId: number;
  fullName: string;
  username: string;
  teamName?: string | null;
  liveState: 'Working' | 'OnBreak' | 'ClockedOut' | 'LateNotClockedIn' | 'NotClockedIn' | string;
  attendanceLogId?: number | null;
  clockInAt?: string | null;
  clockOutAt?: string | null;
  lateMinutes: number;
  activeBreak?: AttendanceBreakDto | null;
  scheduleStartTime: string;
  scheduleEndTime: string;
  gracePeriodMinutes: number;
  preRegisteredLateArrival: boolean;
  lateNoticeReason?: string | null;
  preRegisteredEarlyExit: boolean;
  earlyExitReason?: string | null;
  serverUtcNow: string;
}

export interface AttendancePendingReviewItemDto {
  kind: 'Late' | 'Break' | string;
  id: number;
  userId: number;
  fullName: string;
  date: string;
  category: string;
  minutes: number;
  excessMinutes: number;
  note?: string | null;
}

export interface AgentAttendanceSummaryRowDto {
  userId: number;
  fullName: string;
  username: string;
  teamName?: string | null;
  daysWorked: number;
  totalLateMinutes: number;
  unjustifiedLateMinutes: number;
  lunchMinutes: number;
  lunchExcessMinutes: number;
  bathroomMinutes: number;
  technicalIssueMinutes: number;
  otherBreakMinutes: number;
  justifiedBreakMinutes: number;
  unjustifiedBreakMinutes: number;
}

export interface AttendanceSummaryReportDto {
  period: string;
  fromDate: string;
  toDate: string;
  agents: AgentAttendanceSummaryRowDto[];
  pendingReviews: AttendancePendingReviewItemDto[];
}

export interface RegisterAttendanceNoticeRequestDto {
  userId: number;
  workDate?: string | null;
  isLateArrival: boolean;
  expectedTime?: string | null;
  reason: string;
}
