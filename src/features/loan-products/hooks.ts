import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { loanProductsApi } from '@/features/loan-products/api';
import type { CreateLoanProductDto, UpdateLoanProductDto } from '@/features/loan-products/types';

export const loanProductKeys = {
  all: ['loan-products'] as const,
  list: (onlyActive: boolean) => [...loanProductKeys.all, { onlyActive }] as const,
  detail: (id: number) => [...loanProductKeys.all, 'detail', id] as const,
};

export function useLoanProducts(onlyActive = true) {
  return useQuery({
    queryKey: loanProductKeys.list(onlyActive),
    queryFn: ({ signal }) => loanProductsApi.getAll(onlyActive, signal),
  });
}

export function useCreateLoanProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateLoanProductDto) => loanProductsApi.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: loanProductKeys.all });
    },
  });
}

export function useUpdateLoanProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateLoanProductDto }) =>
      loanProductsApi.update(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: loanProductKeys.all });
    },
  });
}

export function useDeleteLoanProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => loanProductsApi.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: loanProductKeys.all });
    },
  });
}
