import { apiClient } from '@/lib/axios';
import type { PagedRequest, PagedResponse } from '@/types/api';
import type { CreatePaymentDto, PaymentDto } from '@/features/payments/types';

export const paymentsApi = {
  getPaged: async (
    params: PagedRequest,
    signal?: AbortSignal,
  ): Promise<PagedResponse<PaymentDto>> => {
    const { data } = await apiClient.get<PagedResponse<PaymentDto>>('/payments/paged', {
      params,
      signal,
    });
    return data;
  },

  getById: async (id: number, signal?: AbortSignal): Promise<PaymentDto> => {
    const { data } = await apiClient.get<PaymentDto>(`/payments/${id}`, { signal });
    return data;
  },

  getByLoanId: async (loanId: number, signal?: AbortSignal): Promise<PaymentDto[]> => {
    const { data } = await apiClient.get<PaymentDto[]>(`/payments/loan/${loanId}`, { signal });
    return data;
  },

  create: async (payload: CreatePaymentDto): Promise<PaymentDto> => {
    const { data } = await apiClient.post<PaymentDto>('/payments', payload);
    return data;
  },

  reverse: async (id: number, reason: string): Promise<PaymentDto> => {
    const { data } = await apiClient.post<PaymentDto>(`/payments/${id}/reverse`, null, {
      params: { reason },
    });
    return data;
  },
};
