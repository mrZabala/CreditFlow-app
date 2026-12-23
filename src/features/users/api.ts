import { apiClient } from '@/lib/axios';
import type { PagedResponse } from '@/types/api';
import type {
  CollectorOptionDto,
  CreateUserRequestDto,
  ManagedUserDto,
  UpdateUserRequestDto,
  UsersPagedParams,
} from '@/features/users/types';

export const usersApi = {
  getPaged: async (
    params: UsersPagedParams,
    signal?: AbortSignal,
  ): Promise<PagedResponse<ManagedUserDto>> => {
    const { data } = await apiClient.get<PagedResponse<ManagedUserDto>>('/users/paged', {
      params,
      signal,
    });
    return data;
  },

  getCollectors: async (signal?: AbortSignal): Promise<CollectorOptionDto[]> => {
    const { data } = await apiClient.get<CollectorOptionDto[]>('/users/collectors', { signal });
    return data;
  },

  getById: async (id: number, signal?: AbortSignal): Promise<ManagedUserDto> => {
    const { data } = await apiClient.get<ManagedUserDto>(`/users/${id}`, { signal });
    return data;
  },

  create: async (payload: CreateUserRequestDto): Promise<ManagedUserDto> => {
    const { data } = await apiClient.post<ManagedUserDto>('/users', payload);
    return data;
  },

  update: async (id: number, payload: UpdateUserRequestDto): Promise<ManagedUserDto> => {
    const { data } = await apiClient.put<ManagedUserDto>(`/users/${id}`, payload);
    return data;
  },

  archive: async (id: number): Promise<void> => {
    await apiClient.patch(`/users/${id}/archive`);
  },

  restore: async (id: number): Promise<ManagedUserDto> => {
    const { data } = await apiClient.patch<ManagedUserDto>(`/users/${id}/restore`);
    return data;
  },
};
