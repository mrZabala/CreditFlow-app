export interface TeamMemberPerformanceDto {
  userId: number;
  fullName: string;
  username: string;
  teamId?: number | null;
  teamName?: string | null;
  assignedClientsCount: number;
  attendedClientsCount: number;
  targetClientsCount: number;
  collectionGoalAmount: number;
  collectedAmount: number;
  goalCompletionPercentage: number;
  goalDueDate?: string | null;
  daysRemaining?: number | null;
  actionsToday: number;
}

export interface CollectorTeamDto {
  id: number;
  name: string;
  description: string;
  supervisorName?: string | null;
  supervisorUserId?: number | null;
  currency: string;
  teamGoalAmount: number;
  collectedAmount: number;
  goalCompletionPercentage: number;
  goalDueDate?: string | null;
  totalAssignedClients: number;
  totalAttendedClients: number;
  memberCount: number;
  active: boolean;
  members: TeamMemberPerformanceDto[];
}

export interface TeamPerformanceDashboardDto {
  totalTeams: number;
  activeCollectors: number;
  globalGoalAmount: number;
  globalCollectedAmount: number;
  globalCompletionPercentage: number;
  totalAssignedClients: number;
  totalAttendedClients: number;
  teams: CollectorTeamDto[];
  collectors: TeamMemberPerformanceDto[];
}

export interface CreateTeamRequestDto {
  name: string;
  description: string;
  supervisorUserId?: number | null;
  currency: string;
  teamGoalAmount: number;
  goalDueDate?: string | null;
}

export interface UpdateTeamRequestDto extends CreateTeamRequestDto {
  active: boolean;
}

export interface AssignCollectorGoalRequestDto {
  collectionGoalAmount: number;
  targetClientsCount: number;
  goalDueDate: string;
  teamId?: number | null;
}
