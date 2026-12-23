import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usersApi } from '@/features/users/api';
import type {
  CreateUserRequestDto,
  UpdateUserRequestDto,
  UsersPagedParams,
} from '@/features/users/types';

export const userKeys = {
  all: ['users'] as const,
  paged: (params: UsersPagedParams) => [...userKeys.all, 'paged', params] as const,
  collectors: () => [...userKeys.all, 'collectors'] as const,
};

export function useUsersPaged(params: UsersPagedParams) {
  return useQuery({
    queryKey: userKeys.paged(params),
    queryFn: ({ signal }) => usersApi.getPaged(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useCollectorsList(enabled = true) {
  return useQuery({
    queryKey: userKeys.collectors(),
    queryFn: ({ signal }) => usersApi.getCollectors(signal),
    enabled,
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateUserRequestDto) => usersApi.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateUserRequestDto }) =>
      usersApi.update(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

export function useArchiveUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => usersApi.archive(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

export function useRestoreUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => usersApi.restore(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}
