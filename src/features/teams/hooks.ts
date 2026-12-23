import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { teamsApi } from '@/features/teams/api';
import type {
  AssignCollectorGoalRequestDto,
  CreateTeamRequestDto,
  UpdateTeamRequestDto,
} from '@/features/teams/types';
import { userKeys } from '@/features/users/hooks';
import { portfolioKeys } from '@/features/portfolios/hooks';

export const teamKeys = {
  all: ['teams'] as const,
  list: () => [...teamKeys.all, 'list'] as const,
  performance: () => [...teamKeys.all, 'performance'] as const,
};

export function useTeamsList(enabled = true) {
  return useQuery({
    queryKey: teamKeys.list(),
    queryFn: ({ signal }) => teamsApi.getAll(signal),
    enabled,
  });
}

export function useTeamPerformanceDashboard(enabled = true) {
  return useQuery({
    queryKey: teamKeys.performance(),
    queryFn: ({ signal }) => teamsApi.getPerformanceDashboard(signal),
    enabled,
  });
}

export function useCreateTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateTeamRequestDto) => teamsApi.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
      void queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

export function useUpdateTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateTeamRequestDto }) =>
      teamsApi.update(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
      void queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

export function useArchiveTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => teamsApi.archive(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
      void queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

export function useAssignCollectorGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      userId,
      payload,
    }: {
      userId: number;
      payload: AssignCollectorGoalRequestDto;
    }) => teamsApi.assignCollectorGoal(userId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
      void queryClient.invalidateQueries({ queryKey: userKeys.all });
      void queryClient.invalidateQueries({ queryKey: portfolioKeys.mySummary() });
    },
  });
}
