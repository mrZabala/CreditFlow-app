import { apiClient } from '@/lib/axios';
import { isApiError } from '@/lib/errorNormalizer';
import type {
  CreateLoanProductDto,
  LoanProductDto,
  UpdateLoanProductDto,
} from '@/features/loan-products/types';

export const loanProductsApi = {
  getAll: async (onlyActive = true, signal?: AbortSignal): Promise<LoanProductDto[]> => {
    try {
      const { data } = await apiClient.get<LoanProductDto[]>('/loan-products', {
        params: { onlyActive },
        signal,
      });
      return data;
    } catch (error) {
      // Backend returns 404 PROD_007 when no loan products match the filter
      if (isApiError(error) && error.status === 404 && error.code === 'PROD_007') {
        return [];
      }
      throw error;
    }
  },

  getById: async (id: number, signal?: AbortSignal): Promise<LoanProductDto> => {
    const { data } = await apiClient.get<LoanProductDto>(`/loan-products/${id}`, { signal });
    return data;
  },

  create: async (payload: CreateLoanProductDto): Promise<LoanProductDto> => {
    const { data } = await apiClient.post<LoanProductDto>('/loan-products', payload);
    return data;
  },

  update: async (id: number, payload: UpdateLoanProductDto): Promise<LoanProductDto> => {
    const { data } = await apiClient.put<LoanProductDto>(`/loan-products/${id}`, payload);
    return data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`/loan-products/${id}`);
  },
};
