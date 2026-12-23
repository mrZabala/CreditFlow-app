import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PagedRequest } from '@/types/api';
import { paymentsApi } from '@/features/payments/api';
import type { CreatePaymentDto } from '@/features/payments/types';
import { loanKeys } from '@/features/loans/hooks';

export const paymentKeys = {
  all: ['payments'] as const,
  paged: (params: PagedRequest) => [...paymentKeys.all, 'paged', params] as const,
  byLoan: (loanId: number) => [...paymentKeys.all, 'loan', loanId] as const,
  detail: (id: number) => [...paymentKeys.all, 'detail', id] as const,
};

export function usePaymentsPaged(params: PagedRequest) {
  return useQuery({
    queryKey: paymentKeys.paged(params),
    queryFn: ({ signal }) => paymentsApi.getPaged(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function usePaymentsByLoan(loanId: number) {
  return useQuery({
    queryKey: paymentKeys.byLoan(loanId),
    queryFn: ({ signal }) => paymentsApi.getByLoanId(loanId, signal),
    enabled: Number.isInteger(loanId) && loanId > 0,
  });
}

export function usePaymentDetail(id: number) {
  return useQuery({
    queryKey: paymentKeys.detail(id),
    queryFn: ({ signal }) => paymentsApi.getById(id, signal),
    enabled: Number.isInteger(id) && id > 0,
  });
}

export function useCreatePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreatePaymentDto) => paymentsApi.create(payload),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: paymentKeys.all });
      void queryClient.invalidateQueries({ queryKey: loanKeys.all });
      void queryClient.invalidateQueries({ queryKey: loanKeys.detail(created.loanId) });
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useReversePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) => paymentsApi.reverse(id, reason),
    onSuccess: (reversed) => {
      void queryClient.invalidateQueries({ queryKey: paymentKeys.all });
      void queryClient.invalidateQueries({ queryKey: loanKeys.all });
      void queryClient.invalidateQueries({ queryKey: loanKeys.detail(reversed.loanId) });
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}
