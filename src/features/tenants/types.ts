export interface TenantDto {
  id: number;
  name?: string;
  companyName: string;
  taxId: string;
  email?: string;
  companyEmail: string;
  phone: string;
  address: string;
  subscriptionPlan: string;
  maxUsers: number;
  currentUsersCount?: number;
  isActive: boolean;
  creationDate?: string;
}

export interface OnboardTenantRequestDto {
  companyName: string;
  taxId: string;
  companyEmail: string;
  phone: string;
  address: string;
  subscriptionPlan: string;
  maxUsers: number;
  timeZone?: string;
  adminFullName: string;
  adminUsername: string;
  adminEmail: string;
  adminPassword: string;
}

export interface UpdateTenantLimitsRequestDto {
  subscriptionPlan: string;
  maxUsers: number;
}
