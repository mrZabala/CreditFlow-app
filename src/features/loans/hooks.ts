import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { loansApi } from '@/features/loans/api';
import type { CreateLoanDto, LoansPagedParams, SimulateLoanDto } from '@/features/loans/types';

export const loanKeys = {
  all: ['loans'] as const,
  list: () => [...loanKeys.all, 'list'] as const,
  paged: (params: LoansPagedParams) => [...loanKeys.all, 'paged', params] as const,
  byClient: (clientId: number) => [...loanKeys.all, 'client', clientId] as const,
  detail: (id: number) => [...loanKeys.all, 'detail', id] as const,
  approvalLimit: () => [...loanKeys.all, 'approval-limit'] as const,
};

export function useLoansList(enabled = true) {
  return useQuery({
    queryKey: loanKeys.list(),
    queryFn: ({ signal }) => loansApi.getAll(signal),
    enabled,
  });
}

export function useLoansPaged(params: LoansPagedParams) {
  return useQuery({
    queryKey: loanKeys.paged(params),
    queryFn: ({ signal }) => loansApi.getPaged(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useLoansByClient(clientId: number) {
  return useQuery({
    queryKey: loanKeys.byClient(clientId),
    queryFn: ({ signal }) => loansApi.getByClientId(clientId, signal),
    enabled: Number.isInteger(clientId) && clientId > 0,
  });
}

export function useLoanDetail(id: number) {
  return useQuery({
    queryKey: loanKeys.detail(id),
    queryFn: ({ signal }) => loansApi.getById(id, signal),
    enabled: Number.isInteger(id) && id > 0,
  });
}

export function useCreateLoan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateLoanDto) => loansApi.create(payload),
    onSuccess: (created) => {
      queryClient.setQueryData(loanKeys.detail(created.id), created);
      void queryClient.invalidateQueries({ queryKey: loanKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useSimulateLoan() {
  return useMutation({
    mutationFn: (payload: SimulateLoanDto) => loansApi.simulate(payload),
  });
}

export function useLoanApprovalLimit(enabled = true) {
  return useQuery({
    queryKey: loanKeys.approvalLimit(),
    queryFn: ({ signal }) => loansApi.getApprovalLimit(signal),
    enabled,
    staleTime: 5 * 60_000,
  });
}
