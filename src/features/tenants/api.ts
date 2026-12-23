import { apiClient } from '@/lib/axios';
import type { OnboardTenantRequestDto, TenantDto } from '@/features/tenants/types';

export const tenantsApi = {
  onboard: async (payload: OnboardTenantRequestDto): Promise<unknown> => {
    const { data } = await apiClient.post('/tenants/onboard', payload);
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
};
