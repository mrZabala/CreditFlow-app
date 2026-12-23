export interface TenantDto {
  id: number;
  companyName: string;
  taxId: string;
  companyEmail: string;
  phone: string;
  address: string;
  subscriptionPlan: string;
  maxUsers: number;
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
  adminFullName: string;
  adminUsername: string;
  adminEmail: string;
  adminPassword: string;
}
