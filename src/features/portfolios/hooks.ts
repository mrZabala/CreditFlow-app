import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PagedRequest } from '@/types/api';
import { portfoliosApi, type ImportPortfolioFormPayload } from '@/features/portfolios/api';
import type {
  AssignPortfolioRequestDto,
  BulkReassignAccountsRequestDto,
  CreatePaymentPlanRequestDto,
  LogAccountActionRequestDto,
  MyPortfolioQueueParams,
  RegisterAccountPaymentRequestDto,
  ReopenCaseRequestDto,
  TransitionCaseStatusRequestDto,
} from '@/features/portfolios/types';
import { userKeys } from '@/features/users/hooks';
import { teamKeys } from '@/features/teams/hooks';

export const portfolioKeys = {
  all: ['portfolios'] as const,
  batchesPaged: (params: PagedRequest) => [...portfolioKeys.all, 'batches', params] as const,
  batchDetail: (id: number) => [...portfolioKeys.all, 'batch', id] as const,
  batchAccounts: (batchId: number, params: PagedRequest) =>
    [...portfolioKeys.all, 'batch', batchId, 'accounts', params] as const,
  myAssignments: (params: MyPortfolioQueueParams) =>
    [...portfolioKeys.all, 'my-assignments', params] as const,
  myQueue: (params: MyPortfolioQueueParams) =>
    [...portfolioKeys.all, 'my-queue', params] as const,
  mySummary: () => [...portfolioKeys.all, 'my-summary'] as const,
  accountActions: (accountId: number) =>
    [...portfolioKeys.all, 'account', accountId, 'actions'] as const,
  accountPaymentPlan: (accountId: number) =>
    [...portfolioKeys.all, 'account', accountId, 'payment-plan'] as const,
  accountPayments: (accountId: number) =>
    [...portfolioKeys.all, 'account', accountId, 'payments'] as const,
  pendingApprovals: () => [...portfolioKeys.all, 'pending-approvals'] as const,
  auditLogs: (take: number) => [...portfolioKeys.all, 'audit-logs', take] as const,
  staleCases: () => [...portfolioKeys.all, 'stale-cases'] as const,
  mappingTemplates: () => [...portfolioKeys.all, 'mapping-templates'] as const,
};

export function usePortfolioMappingTemplates(enabled = true) {
  return useQuery({
    queryKey: portfolioKeys.mappingTemplates(),
    queryFn: ({ signal }) => portfoliosApi.getMappingTemplates(signal),
    enabled,
  });
}

export function useDeleteMappingTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => portfoliosApi.deleteMappingTemplate(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: portfolioKeys.mappingTemplates() });
    },
  });
}

export function usePortfolioBatchesPaged(params: PagedRequest) {
  return useQuery({
    queryKey: portfolioKeys.batchesPaged(params),
    queryFn: ({ signal }) => portfoliosApi.getBatchesPaged(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function usePortfolioBatchDetail(id: number) {
  return useQuery({
    queryKey: portfolioKeys.batchDetail(id),
    queryFn: ({ signal }) => portfoliosApi.getBatchById(id, signal),
    enabled: Number.isInteger(id) && id > 0,
  });
}

export function usePortfolioBatchAccounts(batchId: number, params: PagedRequest) {
  return useQuery({
    queryKey: portfolioKeys.batchAccounts(batchId, params),
    queryFn: ({ signal }) => portfoliosApi.getBatchAccountsPaged(batchId, params, signal),
    enabled: Number.isInteger(batchId) && batchId > 0,
    placeholderData: keepPreviousData,
  });
}

export function usePreviewPortfolioFile() {
  return useMutation({
    mutationFn: (file: File) => portfoliosApi.previewFile(file),
  });
}

export function useImportPortfolioBatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ImportPortfolioFormPayload) => portfoliosApi.importBatch(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: portfolioKeys.all });
      void queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

export function useAssignPortfolioBatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ batchId, payload }: { batchId: number; payload: AssignPortfolioRequestDto }) =>
      portfoliosApi.assignBatch(batchId, payload),
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: portfolioKeys.all });
      void queryClient.invalidateQueries({ queryKey: portfolioKeys.batchDetail(variables.batchId) });
      void queryClient.invalidateQueries({ queryKey: userKeys.all });
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
    },
  });
}

export function useMyPortfolioAssignments(params: MyPortfolioQueueParams, enabled = true) {
  return useQuery({
    queryKey: portfolioKeys.myAssignments(params),
    queryFn: ({ signal }) => portfoliosApi.getMyAssignments(params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useMyPortfolioQueue(params: MyPortfolioQueueParams, enabled = true) {
  return useQuery({
    queryKey: portfolioKeys.myQueue(params),
    queryFn: ({ signal }) => portfoliosApi.getMyQueue(params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useMyPortfolioSummary(enabled = true) {
  return useQuery({
    queryKey: portfolioKeys.mySummary(),
    queryFn: ({ signal }) => portfoliosApi.getMySummary(signal),
    enabled,
  });
}

export function usePortfolioAccountActions(accountId: number) {
  return useQuery({
    queryKey: portfolioKeys.accountActions(accountId),
    queryFn: ({ signal }) => portfoliosApi.getAccountActions(accountId, signal),
    enabled: Number.isInteger(accountId) && accountId > 0,
  });
}

export function useLogPortfolioAccountAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      accountId,
      payload,
    }: {
      accountId: number;
      payload: LogAccountActionRequestDto;
    }) => portfoliosApi.logAccountAction(accountId, payload),
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({
        queryKey: portfolioKeys.accountActions(variables.accountId),
      });
      void queryClient.invalidateQueries({ queryKey: portfolioKeys.all });
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useBulkReassignAccounts() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: BulkReassignAccountsRequestDto) =>
      portfoliosApi.bulkReassignAccounts(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: portfolioKeys.all });
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
      void queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

export function useAccountPaymentPlan(accountId: number) {
  return useQuery({
    queryKey: portfolioKeys.accountPaymentPlan(accountId),
    queryFn: ({ signal }) => portfoliosApi.getPaymentPlan(accountId, signal),
    enabled: Number.isInteger(accountId) && accountId > 0,
  });
}

export function useCreatePaymentPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      accountId,
      payload,
    }: {
      accountId: number;
      payload: CreatePaymentPlanRequestDto;
    }) => portfoliosApi.createPaymentPlan(accountId, payload),
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({
        queryKey: portfolioKeys.accountPaymentPlan(variables.accountId),
      });
      void queryClient.invalidateQueries({
        queryKey: portfolioKeys.accountActions(variables.accountId),
      });
      void queryClient.invalidateQueries({ queryKey: portfolioKeys.all });
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
    },
  });
}

export function useAccountPayments(accountId: number) {
  return useQuery({
    queryKey: portfolioKeys.accountPayments(accountId),
    queryFn: ({ signal }) => portfoliosApi.getAccountPayments(accountId, signal),
    enabled: Number.isInteger(accountId) && accountId > 0,
  });
}

export function useRegisterAccountPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      accountId,
      payload,
    }: {
      accountId: number;
      payload: RegisterAccountPaymentRequestDto;
    }) => portfoliosApi.registerAccountPayment(accountId, payload),
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({
        queryKey: portfolioKeys.accountPayments(variables.accountId),
      });
      void queryClient.invalidateQueries({
        queryKey: portfolioKeys.accountPaymentPlan(variables.accountId),
      });
      void queryClient.invalidateQueries({ queryKey: portfolioKeys.all });
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useReverseAccountPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ paymentId, reason }: { paymentId: number; reason: string }) =>
      portfoliosApi.reverseAccountPayment(paymentId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: portfolioKeys.all });
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useTransitionCaseStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      accountId,
      payload,
    }: {
      accountId: number;
      payload: TransitionCaseStatusRequestDto;
    }) => portfoliosApi.transitionCaseStatus(accountId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: portfolioKeys.all });
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
    },
  });
}

export function useReopenCase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ accountId, payload }: { accountId: number; payload: ReopenCaseRequestDto }) =>
      portfoliosApi.reopenCase(accountId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: portfolioKeys.all });
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
    },
  });
}

export function usePendingApprovals(enabled = true) {
  return useQuery({
    queryKey: portfolioKeys.pendingApprovals(),
    queryFn: ({ signal }) => portfoliosApi.getPendingApprovals(signal),
    enabled,
  });
}

export function useApprovePaymentPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (planId: number) => portfoliosApi.approvePaymentPlan(planId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: portfolioKeys.all });
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
    },
  });
}

export function useRejectPaymentPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ planId, reason }: { planId: number; reason: string }) =>
      portfoliosApi.rejectPaymentPlan(planId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: portfolioKeys.all });
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
    },
  });
}

export function usePortfolioAuditLogs(take = 30, enabled = true) {
  return useQuery({
    queryKey: portfolioKeys.auditLogs(take),
    queryFn: ({ signal }) => portfoliosApi.getAuditLogs(take, signal),
    enabled,
  });
}

export function useStaleCases(enabled = true) {
  return useQuery({
    queryKey: portfolioKeys.staleCases(),
    queryFn: ({ signal }) => portfoliosApi.getStaleCases(signal),
    enabled,
  });
}
