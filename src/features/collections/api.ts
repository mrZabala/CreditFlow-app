import { apiClient } from '@/lib/axios';
import type {
  CollectionActionDto,
  CreateCollectionActionDto,
} from '@/features/collections/types';

export const collectionsApi = {
  getByLoanId: async (loanId: number, signal?: AbortSignal): Promise<CollectionActionDto[]> => {
    const { data } = await apiClient.get<CollectionActionDto[]>(`/collections/loan/${loanId}`, {
      signal,
    });
    return data;
  },

  getOverduePromises: async (signal?: AbortSignal): Promise<CollectionActionDto[]> => {
    const { data } = await apiClient.get<CollectionActionDto[]>('/collections/overdue-promises', {
      signal,
    });
    return data;
  },

  create: async (payload: CreateCollectionActionDto): Promise<CollectionActionDto> => {
    const { data } = await apiClient.post<CollectionActionDto>('/collections', payload);
    return data;
  },
};
