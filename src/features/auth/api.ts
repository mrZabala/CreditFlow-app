import { apiClient } from '@/lib/axios';
import type {
  AuthResponseDto,
  LoginRequestDto,
  RegisterUserDto,
  RoleDto,
  UpdateUserRoleDto,
  UserDto,
} from '@/features/auth/types';

export const authApi = {
  getRoles: async (signal?: AbortSignal): Promise<RoleDto[]> => {
    const { data } = await apiClient.get<RoleDto[]>('/auth/roles', { signal });
    return data;
  },

  login: async (payload: LoginRequestDto): Promise<AuthResponseDto> => {
    const { data } = await apiClient.post<AuthResponseDto>('/auth/login', payload);
    return data;
  },

  register: async (payload: RegisterUserDto): Promise<AuthResponseDto> => {
    const { data } = await apiClient.post<AuthResponseDto>('/auth/register', payload);
    return data;
  },

  refresh: async (refreshToken: string): Promise<AuthResponseDto> => {
    const { data } = await apiClient.post<AuthResponseDto>('/auth/refresh', { refreshToken });
    return data;
  },

  revoke: async (refreshToken: string): Promise<void> => {
    await apiClient.post('/auth/revoke', { refreshToken });
  },

  me: async (signal?: AbortSignal): Promise<UserDto> => {
    const { data } = await apiClient.get<UserDto>('/auth/me', { signal });
    return data;
  },

  updateUserRole: async (userId: number, payload: UpdateUserRoleDto): Promise<UserDto> => {
    const { data } = await apiClient.put<UserDto>(`/auth/users/${userId}/role`, payload);
    return data;
  },
};
