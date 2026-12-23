import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { collectionsApi } from '@/features/collections/api';
import type { CreateCollectionActionDto } from '@/features/collections/types';

export const collectionKeys = {
  all: ['collections'] as const,
  byLoan: (loanId: number) => [...collectionKeys.all, 'loan', loanId] as const,
  overduePromises: () => [...collectionKeys.all, 'overdue-promises'] as const,
};

export function useCollectionsByLoan(loanId: number) {
  return useQuery({
    queryKey: collectionKeys.byLoan(loanId),
    queryFn: ({ signal }) => collectionsApi.getByLoanId(loanId, signal),
    enabled: Number.isInteger(loanId) && loanId > 0,
  });
}

export function useOverduePromises(enabled = true) {
  return useQuery({
    queryKey: collectionKeys.overduePromises(),
    queryFn: ({ signal }) => collectionsApi.getOverduePromises(signal),
    enabled,
  });
}

export function useCreateCollectionAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateCollectionActionDto) => collectionsApi.create(payload),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: collectionKeys.byLoan(created.loanId) });
      void queryClient.invalidateQueries({ queryKey: collectionKeys.overduePromises() });
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}
