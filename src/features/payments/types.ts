import type { PaymentMethod } from '@/types/enums';
import type { InstallmentDto } from '@/features/loans/types';

export interface CreatePaymentDto {
  loanId: number;
  amount: number;
  totalPaid: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  referenceNumber: string;
  notes: string;
  idempotencyKey: string;
}

export interface PaymentAllocationDto {
  id: number;
  installmentId: number;
  appliedToLateFee: number;
  appliedToInterest: number;
  appliedToPrincipal: number;
  installment?: InstallmentDto | null;
}

export interface PaymentDto extends CreatePaymentDto {
  id: number;
  receiptNumber: string;
  isReversed: boolean;
  reversedDate?: string | null;
  reversalReason?: string | null;
  allocations: PaymentAllocationDto[];
}
