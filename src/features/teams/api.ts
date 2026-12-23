import { apiClient } from '@/lib/axios';
import type {
  AssignCollectorGoalRequestDto,
  CollectorTeamDto,
  CreateTeamRequestDto,
  TeamMemberPerformanceDto,
  TeamPerformanceDashboardDto,
  UpdateTeamRequestDto,
} from '@/features/teams/types';

export const teamsApi = {
  getAll: async (signal?: AbortSignal): Promise<CollectorTeamDto[]> => {
    const { data } = await apiClient.get<CollectorTeamDto[]>('/teams', { signal });
    return data;
  },

  getPerformanceDashboard: async (signal?: AbortSignal): Promise<TeamPerformanceDashboardDto> => {
    const { data } = await apiClient.get<TeamPerformanceDashboardDto>('/teams/performance', {
      signal,
    });
    return data;
  },

  create: async (payload: CreateTeamRequestDto): Promise<CollectorTeamDto> => {
    const { data } = await apiClient.post<CollectorTeamDto>('/teams', payload);
    return data;
  },

  update: async (id: number, payload: UpdateTeamRequestDto): Promise<CollectorTeamDto> => {
    const { data } = await apiClient.put<CollectorTeamDto>(`/teams/${id}`, payload);
    return data;
  },

  archive: async (id: number): Promise<void> => {
    await apiClient.patch(`/teams/${id}/archive`);
  },

  assignCollectorGoal: async (
    userId: number,
    payload: AssignCollectorGoalRequestDto,
  ): Promise<TeamMemberPerformanceDto> => {
    const { data } = await apiClient.put<TeamMemberPerformanceDto>(
      `/users/${userId}/goal`,
      payload,
    );
    return data;
  },
};
