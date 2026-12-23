import type { PagedRequest } from '@/types/api';

export interface ManagedUserDto {
  id: number;
  fullName: string;
  username: string;
  email: string;
  roleId: number;
  role: string;
  active: boolean;
  isArchived: boolean;
  assignedAccountsCount: number;
  attendedAccountsCount?: number;
  targetClientsCount?: number;
  collectionGoalAmount?: number;
  collectedAmount?: number;
  goalDueDate?: string | null;
  teamId?: number | null;
  teamName?: string | null;
  lastLoginDate?: string | null;
  creationDate?: string;
}

export interface CollectorOptionDto {
  id: number;
  fullName: string;
  username: string;
  email: string;
  activeAssignedAccounts: number;
  activeAssignedBalance: number;
}

export interface CreateUserRequestDto {
  fullName: string;
  username: string;
  email: string;
  password: string;
  roleId: number;
}

export interface UpdateUserRequestDto {
  fullName: string;
  email: string;
  roleId: number;
  active: boolean;
  newPassword?: string | null;
}

export interface UsersPagedParams extends PagedRequest {
  role?: string;
  includeArchived?: boolean;
}
