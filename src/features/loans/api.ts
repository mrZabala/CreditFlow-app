import { apiClient } from '@/lib/axios';
import type { PagedResponse } from '@/types/api';
import type {
  CreateLoanDto,
  LoanDetailDto,
  LoanDto,
  LoanSimulationDto,
  LoansPagedParams,
  SimulateLoanDto,
} from '@/features/loans/types';

export const loansApi = {
  getAll: async (signal?: AbortSignal): Promise<LoanDto[]> => {
    const { data } = await apiClient.get<LoanDto[]>('/loans', { signal });
    return data;
  },

  getPaged: async (
    params: LoansPagedParams,
    signal?: AbortSignal,
  ): Promise<PagedResponse<LoanDto>> => {
    const { data } = await apiClient.get<PagedResponse<LoanDto>>('/loans/paged', {
      params,
      signal,
    });
    return data;
  },

  getById: async (id: number, signal?: AbortSignal): Promise<LoanDetailDto> => {
    const { data } = await apiClient.get<LoanDetailDto>(`/loans/${id}`, { signal });
    return data;
  },

  getByClientId: async (clientId: number, signal?: AbortSignal): Promise<LoanDto[]> => {
    const { data } = await apiClient.get<LoanDto[]>(`/loans/client/${clientId}`, { signal });
    return data;
  },

  create: async (payload: CreateLoanDto): Promise<LoanDetailDto> => {
    const { data } = await apiClient.post<LoanDetailDto>('/loans', payload);
    return data;
  },

  simulate: async (payload: SimulateLoanDto): Promise<LoanSimulationDto> => {
    const { data } = await apiClient.post<LoanSimulationDto>('/loans/simulate', payload);
    return data;
  },

  getApprovalLimit: async (signal?: AbortSignal): Promise<number> => {
    const { data } = await apiClient.get<{ analystMaxApprovalAmount: number }>(
      '/loans/approval-limit',
      { signal },
    );
    return data.analystMaxApprovalAmount;
  },
};
