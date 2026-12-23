import type { RiskLevel } from '@/types/enums';

export interface CreateClientDto {
  documentNumber: string;
  fullName: string;
  phone: string;
  email: string;
  address: string;
  monthlyIncome: number;
  creditLimit: number;
  riskLevel: RiskLevel;
}

export interface UpdateClientDto extends CreateClientDto {
  id: number;
  active: boolean;
}

export interface ClientDto extends CreateClientDto {
  id: number;
  active: boolean;
}
