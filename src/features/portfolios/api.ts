import { apiClient } from '@/lib/axios';
import type { PagedRequest, PagedResponse } from '@/types/api';
import type {
  AssignPortfolioRequestDto,
  AssignPortfolioResponseDto,
  BulkReassignAccountsRequestDto,
  CreatePaymentPlanRequestDto,
  LogAccountActionRequestDto,
  MyPortfolioQueueDto,
  MyPortfolioQueueParams,
  MyPortfolioSummaryDto,
  PortfolioAccountActionDto,
  PortfolioAccountDto,
  PortfolioAccountPaymentDto,
  PortfolioAuditLogDto,
  PortfolioBatchDto,
  PortfolioColumnMapping,
  PortfolioCurrency,
  PortfolioMappingTemplateDto,
  PortfolioPaymentPlanDto,
  PortfolioPreviewResponseDto,
  RegisterAccountPaymentRequestDto,
  ReopenCaseRequestDto,
  StaleCaseAlertDto,
  TransitionCaseStatusRequestDto,
} from '@/features/portfolios/types';
import type { PortfolioCollectionType } from '@/types/enums';

export interface ImportPortfolioFormPayload {
  file: File;
  name: string;
  sourceEntity: string;
  currency: PortfolioCurrency;
  collectionType: PortfolioCollectionType;
  columnMapping?: PortfolioColumnMapping;
}

const LOCAL_TEMPLATES_KEY = 'creditflow.localMappingTemplates.v1';

export function getLocalMappingTemplates(): PortfolioMappingTemplateDto[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PortfolioMappingTemplateDto[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalMappingTemplate(
  template: Omit<PortfolioMappingTemplateDto, 'id'>,
): PortfolioMappingTemplateDto {
  const existing = getLocalMappingTemplates();
  const next: PortfolioMappingTemplateDto = {
    ...template,
    id: -Date.now(), // Negative ID distinguishes local presets from server templates
  };
  try {
    window.localStorage.setItem(LOCAL_TEMPLATES_KEY, JSON.stringify([next, ...existing]));
  } catch {
    // Ignore quota errors
  }
  return next;
}

function cleanPagedParams(params: PagedRequest) {
  return {
    pageNumber: params.pageNumber ?? 1,
    pageSize: params.pageSize ?? 20,
    ...(params.search?.trim() ? { search: params.search.trim() } : {}),
  };
}

export const portfoliosApi = {
  previewFile: async (file: File): Promise<PortfolioPreviewResponseDto> => {
    const formData = new FormData();
    formData.append('file', file);
    // Content-Type is removed automatically by Axios interceptor so browser attaches boundary
    const { data } = await apiClient.post<PortfolioPreviewResponseDto>(
      '/portfolios/preview',
      formData,
    );
    return data;
  },

  importBatch: async (payload: ImportPortfolioFormPayload): Promise<PortfolioBatchDto> => {
    const formData = new FormData();
    formData.append('file', payload.file);
    formData.append('name', payload.name);
    formData.append('sourceEntity', payload.sourceEntity);
    formData.append('currency', payload.currency);
    formData.append('collectionType', String(payload.collectionType));
    if (payload.columnMapping && Object.keys(payload.columnMapping).length > 0) {
      formData.append('columnMappingJson', JSON.stringify(payload.columnMapping));
    }

    const { data } = await apiClient.post<PortfolioBatchDto>('/portfolios/import', formData);
    return data;
  },

  getMappingTemplates: async (signal?: AbortSignal): Promise<PortfolioMappingTemplateDto[]> => {
    const local = getLocalMappingTemplates();
    try {
      const { data } = await apiClient.get<PortfolioMappingTemplateDto[]>(
        '/portfolios/mapping-templates',
        { signal },
      );
      return [...data, ...local];
    } catch {
      return local;
    }
  },

  deleteMappingTemplate: async (id: number): Promise<void> => {
    if (id < 0) {
      const remaining = getLocalMappingTemplates().filter((t) => t.id !== id);
      window.localStorage.setItem(LOCAL_TEMPLATES_KEY, JSON.stringify(remaining));
      return;
    }
    await apiClient.delete(`/portfolios/mapping-templates/${id}`);
  },

  getBatchesPaged: async (
    params: PagedRequest,
    signal?: AbortSignal,
  ): Promise<PagedResponse<PortfolioBatchDto>> => {
    const { data } = await apiClient.get<PagedResponse<PortfolioBatchDto>>('/portfolios/paged', {
      params: cleanPagedParams(params),
      signal,
    });
    return data;
  },

  getBatchById: async (id: number, signal?: AbortSignal): Promise<PortfolioBatchDto> => {
    const { data } = await apiClient.get<PortfolioBatchDto>(`/portfolios/${id}`, { signal });
    return data;
  },

  getBatchAccountsPaged: async (
    batchId: number,
    params: PagedRequest,
    signal?: AbortSignal,
  ): Promise<PagedResponse<PortfolioAccountDto>> => {
    const { data } = await apiClient.get<PagedResponse<PortfolioAccountDto>>(
      `/portfolios/${batchId}/accounts`,
      { params: cleanPagedParams(params), signal },
    );
    return data;
  },

  assignBatch: async (
    batchId: number,
    payload: AssignPortfolioRequestDto,
  ): Promise<AssignPortfolioResponseDto> => {
    const { data } = await apiClient.post<AssignPortfolioResponseDto>(
      `/portfolios/${batchId}/assign`,
      payload,
    );
    return data;
  },

  getMyAssignments: async (
    params: MyPortfolioQueueParams,
    signal?: AbortSignal,
  ): Promise<PagedResponse<PortfolioAccountDto>> => {
    const { data } = await apiClient.get<PagedResponse<PortfolioAccountDto>>(
      '/portfolios/my-assignments',
      {
        params: {
          ...cleanPagedParams(params),
          ...(params.status !== undefined ? { status: params.status } : {}),
          ...(params.quickFilter ? { quickFilter: params.quickFilter } : {}),
        },
        signal,
      },
    );
    return data;
  },

  getMySummary: async (signal?: AbortSignal): Promise<MyPortfolioSummaryDto> => {
    const { data } = await apiClient.get<MyPortfolioSummaryDto>('/portfolios/my-summary', {
      signal,
    });
    return data;
  },

  getMyQueue: async (
    params: MyPortfolioQueueParams,
    signal?: AbortSignal,
  ): Promise<MyPortfolioQueueDto> => {
    const { data } = await apiClient.get<MyPortfolioQueueDto>('/portfolios/my-queue', {
      params: {
        ...cleanPagedParams(params),
        ...(params.status !== undefined ? { status: params.status } : {}),
        ...(params.quickFilter ? { quickFilter: params.quickFilter } : {}),
      },
      signal,
    });
    return data;
  },

  getAccountActions: async (
    accountId: number,
    signal?: AbortSignal,
  ): Promise<PortfolioAccountActionDto[]> => {
    const { data } = await apiClient.get<PortfolioAccountActionDto[]>(
      `/portfolios/accounts/${accountId}/actions`,
      { signal },
    );
    return data;
  },

  logAccountAction: async (
    accountId: number,
    payload: LogAccountActionRequestDto,
  ): Promise<PortfolioAccountActionDto> => {
    const { data } = await apiClient.post<PortfolioAccountActionDto>(
      `/portfolios/accounts/${accountId}/actions`,
      payload,
    );
    return data;
  },

  reassignAccount: async (accountId: number, collectorId: number): Promise<PortfolioAccountDto> => {
    const { data } = await apiClient.patch<PortfolioAccountDto>(
      `/portfolios/accounts/${accountId}/reassign`,
      { collectorId },
    );
    return data;
  },

  bulkReassignAccounts: async (
    payload: BulkReassignAccountsRequestDto,
  ): Promise<{ reassignedCount: number }> => {
    const { data } = await apiClient.post<{ reassignedCount: number }>(
      '/portfolios/accounts/reassign-bulk',
      payload,
    );
    return data;
  },

  getPaymentPlan: async (
    accountId: number,
    signal?: AbortSignal,
  ): Promise<PortfolioPaymentPlanDto | null> => {
    const { data } = await apiClient.get<PortfolioPaymentPlanDto | null>(
      `/portfolios/accounts/${accountId}/payment-plan`,
      { signal },
    );
    return data || null;
  },

  createPaymentPlan: async (
    accountId: number,
    payload: CreatePaymentPlanRequestDto,
  ): Promise<PortfolioPaymentPlanDto> => {
    const { data } = await apiClient.post<PortfolioPaymentPlanDto>(
      `/portfolios/accounts/${accountId}/payment-plan`,
      payload,
    );
    return data;
  },

  getAccountPayments: async (
    accountId: number,
    signal?: AbortSignal,
  ): Promise<PortfolioAccountPaymentDto[]> => {
    const { data } = await apiClient.get<PortfolioAccountPaymentDto[]>(
      `/portfolios/accounts/${accountId}/payments`,
      { signal },
    );
    return data;
  },

  registerAccountPayment: async (
    accountId: number,
    payload: RegisterAccountPaymentRequestDto,
  ): Promise<PortfolioAccountPaymentDto> => {
    const { data } = await apiClient.post<PortfolioAccountPaymentDto>(
      `/portfolios/accounts/${accountId}/payments`,
      payload,
    );
    return data;
  },

  reverseAccountPayment: async (
    paymentId: number,
    reason: string,
  ): Promise<PortfolioAccountPaymentDto> => {
    const { data } = await apiClient.post<PortfolioAccountPaymentDto>(
      `/portfolios/accounts/payments/${paymentId}/reverse`,
      null,
      { params: { reason } },
    );
    return data;
  },

  transitionCaseStatus: async (
    accountId: number,
    payload: TransitionCaseStatusRequestDto,
  ): Promise<PortfolioAccountDto> => {
    const { data } = await apiClient.post<PortfolioAccountDto>(
      `/portfolios/accounts/${accountId}/status`,
      payload,
    );
    return data;
  },

  reopenCase: async (
    accountId: number,
    payload: ReopenCaseRequestDto,
  ): Promise<PortfolioAccountDto> => {
    const { data } = await apiClient.post<PortfolioAccountDto>(
      `/portfolios/accounts/${accountId}/reopen`,
      payload,
    );
    return data;
  },

  getPendingApprovals: async (signal?: AbortSignal): Promise<PortfolioPaymentPlanDto[]> => {
    const { data } = await apiClient.get<PortfolioPaymentPlanDto[]>('/portfolios/pending-approvals', {
      signal,
    });
    return data;
  },

  approvePaymentPlan: async (planId: number): Promise<PortfolioPaymentPlanDto> => {
    const { data } = await apiClient.post<PortfolioPaymentPlanDto>(
      `/portfolios/payment-plans/${planId}/approve`,
    );
    return data;
  },

  rejectPaymentPlan: async (planId: number, reason: string): Promise<PortfolioPaymentPlanDto> => {
    const { data } = await apiClient.post<PortfolioPaymentPlanDto>(
      `/portfolios/payment-plans/${planId}/reject`,
      { reason },
    );
    return data;
  },

  getAuditLogs: async (take = 50, signal?: AbortSignal): Promise<PortfolioAuditLogDto[]> => {
    const { data } = await apiClient.get<PortfolioAuditLogDto[]>('/portfolios/audit-logs', {
      params: { take },
      signal,
    });
    return data;
  },

  getStaleCases: async (signal?: AbortSignal): Promise<StaleCaseAlertDto[]> => {
    const { data } = await apiClient.get<StaleCaseAlertDto[]>('/portfolios/stale-cases', {
      signal,
    });
    return data;
  },
};
