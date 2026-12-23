import { apiClient } from '@/lib/axios';
import type {
  OnboardTenantRequestDto,
  TenantDto,
  UpdateTenantLimitsRequestDto,
} from '@/features/tenants/types';

export const tenantsApi = {
  onboard: async (payload: OnboardTenantRequestDto): Promise<TenantDto> => {
    const { data } = await apiClient.post<TenantDto>('/tenants/onboard', payload);
    return data;
  },

  create: async (payload: OnboardTenantRequestDto): Promise<TenantDto> => {
    const { data } = await apiClient.post<TenantDto>('/tenants', payload);
    return data;
  },

  getAll: async (signal?: AbortSignal): Promise<TenantDto[]> => {
    const { data } = await apiClient.get<TenantDto[]>('/tenants', { signal });
    return data;
  },

  updateStatus: async (id: number, isActive: boolean): Promise<TenantDto> => {
    const { data } = await apiClient.patch<TenantDto>(`/tenants/${id}/status`, { isActive });
    return data;
  },

  updateLimits: async (
    id: number,
    payload: UpdateTenantLimitsRequestDto,
  ): Promise<TenantDto> => {
    const { data } = await apiClient.patch<TenantDto>(`/tenants/${id}/limits`, payload);
    return data;
  },
};
