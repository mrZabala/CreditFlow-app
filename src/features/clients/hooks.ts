import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PagedRequest } from '@/types/api';
import { clientsApi } from '@/features/clients/api';
import type { CreateClientDto, UpdateClientDto } from '@/features/clients/types';

export const clientKeys = {
  all: ['clients'] as const,
  list: () => [...clientKeys.all, 'list'] as const,
  paged: (params: PagedRequest) => [...clientKeys.all, 'paged', params] as const,
  detail: (id: number) => [...clientKeys.all, 'detail', id] as const,
};

export function useClientsList(enabled = true) {
  return useQuery({
    queryKey: clientKeys.list(),
    queryFn: ({ signal }) => clientsApi.getAll(signal),
    enabled,
  });
}

export function useClientsPaged(params: PagedRequest) {
  return useQuery({
    queryKey: clientKeys.paged(params),
    queryFn: ({ signal }) => clientsApi.getPaged(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useClientDetail(id: number) {
  return useQuery({
    queryKey: clientKeys.detail(id),
    queryFn: ({ signal }) => clientsApi.getById(id, signal),
    enabled: Number.isInteger(id) && id > 0,
  });
}

export function useCreateClient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateClientDto) => clientsApi.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: clientKeys.all });
    },
  });
}

export function useUpdateClient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateClientDto }) =>
      clientsApi.update(id, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(clientKeys.detail(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: clientKeys.all });
    },
  });
}

export function useDeleteClient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => clientsApi.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: clientKeys.all });
    },
  });
}
