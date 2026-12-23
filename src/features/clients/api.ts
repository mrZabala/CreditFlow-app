import { apiClient } from '@/lib/axios';
import type { PagedRequest, PagedResponse } from '@/types/api';
import type { ClientDto, CreateClientDto, UpdateClientDto } from '@/features/clients/types';

export const clientsApi = {
  getAll: async (signal?: AbortSignal): Promise<ClientDto[]> => {
    const { data } = await apiClient.get<ClientDto[]>('/clients', { signal });
    return data;
  },

  getPaged: async (
    params: PagedRequest,
    signal?: AbortSignal,
  ): Promise<PagedResponse<ClientDto>> => {
    const { data } = await apiClient.get<PagedResponse<ClientDto>>('/clients/paged', {
      params,
      signal,
    });
    return data;
  },

  getById: async (id: number, signal?: AbortSignal): Promise<ClientDto> => {
    const { data } = await apiClient.get<ClientDto>(`/clients/${id}`, { signal });
    return data;
  },

  getByDocument: async (documentNumber: string, signal?: AbortSignal): Promise<ClientDto> => {
    const { data } = await apiClient.get<ClientDto>(
      `/clients/by-document/${encodeURIComponent(documentNumber.trim())}`,
      { signal },
    );
    return data;
  },

  create: async (payload: CreateClientDto): Promise<ClientDto> => {
    const { data } = await apiClient.post<ClientDto>('/clients', payload);
    return data;
  },

  update: async (id: number, payload: UpdateClientDto): Promise<ClientDto> => {
    const { data } = await apiClient.put<ClientDto>(`/clients/${id}`, payload);
    return data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`/clients/${id}`);
  },
};
