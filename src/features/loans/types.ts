import type { InstallmentStatus, LoanStatus } from '@/types/enums';
import type { PagedRequest } from '@/types/api';

export interface InstallmentDto {
  id: number;
  installmentNumber: number;
  dueDate: string;
  principalAmount: number;
  interestAmount: number;
  lateFeeAmount: number;
  totalDue: number;
  amountPaid: number;
  status: InstallmentStatus;
  paidDate?: string | null;
}

export interface LoanDto {
  id: number;
  loanNumber: string;
  clientId: number;
  loanProductId: number;
  principalAmount: number;
  interestRate: number;
  lateFeeRate: number;
  termMonths: number;
  totalAmount: number;
  remainingBalance: number;
  status: LoanStatus;
  disbursementDate: string;
  firstPaymentDate: string;
  installments: InstallmentDto[];
}

export interface LoanDetailDto extends LoanDto {
  clientName?: string | null;
  loanProductName?: string | null;
}

export interface CreateLoanDto {
  clientId: number;
  loanProductId: number;
  principalAmount: number;
  termMonths: number;
  interestRate?: number | null;
  startDate: string;
  firstPaymentDate: string;
}

export interface SimulateLoanDto {
  loanProductId: number;
  principalAmount: number;
  termMonths: number;
  customInterestRate?: number | null;
  startDate: string;
}

export interface LoanSimulationInstallmentDto {
  installmentNumber: number;
  dueDate: string;
  principalAmount: number;
  interestAmount: number;
  totalDue: number;
}

export interface LoanSimulationDto {
  monthlyPayment: number;
  totalInterest: number;
  totalToPay: number;
  installments: LoanSimulationInstallmentDto[];
}

export interface LoansPagedParams extends PagedRequest {
  status?: LoanStatus;
  clientId?: number;
}
