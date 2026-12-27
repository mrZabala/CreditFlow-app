import { apiClient } from '@/lib/axios';
import type { CollectionChannel, PaymentMethod } from '@/types/enums';

export interface PowerDialerNextDto {
  hasNext: boolean;
  clientId?: number | null;
  accountId?: number | null;
  debtorName?: string | null;
  externalAccountNumber?: string | null;
  reason?: string | null;
  remainingInQueue: number;
}

export interface ComplianceCheckDto {
  clientId: number;
  isWithinLegalHours: boolean;
  legalStartHour: number;
  legalEndHour: number;
  contactsToday: number;
  maxDailyContacts: number;
  limitReached: boolean;
  warningMessage?: string | null;
}

export interface BatchReconciliationResultDto {
  totalRows: number;
  reconciledExistingCount: number;
  createdReconciledCount: number;
  unmatchedCount: number;
  totalReconciledAmount: number;
  unmatchedDetails: string[];
}

export interface QaActionCandidateDto {
  actionId: number;
  actionDate: string;
  agentUserId: number;
  agentName: string;
  debtorName: string;
  externalAccountNumber: string;
  channel: CollectionChannel;
  phoneUsed?: string | null;
  callDurationSeconds?: number | null;
  recordingUrl?: string | null;
  notes: string;
  alreadyEvaluated: boolean;
}

export interface QaEvaluationDto {
  id: number;
  portfolioAccountActionId: number;
  agentUserId: number;
  agentName: string;
  evaluatorName: string;
  greetingScore: number;
  verificationScore: number;
  objectionHandlingScore: number;
  dispositionAccuracyScore: number;
  totalScore: number;
  passed: boolean;
  feedback?: string | null;
  evaluatedAt: string;
}

export interface CommissionRuleDto {
  id: number;
  name: string;
  minDaysPastDue: number;
  maxDaysPastDue: number;
  recoveryCommissionPercentage: number;
  cardActivationBonus: number;
  currency: string;
  active: boolean;
}

export interface AgentCommissionSummaryDto {
  agentId: number;
  agentName: string;
  reconciledRecoveryAmount: number;
  recoveryCommissionAmount: number;
  validatedCardsActivated: number;
  cardBonusAmount: number;
  totalPayout: number;
  currency: string;
}

export interface CommissionSettlementDto {
  id: number;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  totalRecoveryAmount: number;
  totalCommissionPayout: number;
  agentsCount: number;
  currency: string;
  status: string;
  closedAt: string;
  notes?: string | null;
}

export interface PublicDebtorPortalDto {
  maskedDebtorName: string;
  bankName: string;
  maskedAccountNumber: string;
  productName: string;
  currency: string;
  remainingBalance: number;
  suggestedDiscountAmount: number;
  singlePaymentOfferAmount: number;
  daysPastDue: number;
  expiresAt: string;
}

export const enterpriseApi = {
  getNextPowerDialer: (currentClientId?: number) =>
    apiClient
      .get<PowerDialerNextDto>('/enterprise/power-dialer/next', { params: { currentClientId } })
      .then((r) => r.data),
  checkCompliance: (clientId: number) =>
    apiClient.get<ComplianceCheckDto>(`/enterprise/compliance/check/${clientId}`).then((r) => r.data),
  reconcileBankFile: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return apiClient
      .post<BatchReconciliationResultDto>('/enterprise/payments/reconcile-file', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data);
  },
  exportBankReturnCsv: async (bankId?: number) => {
    const res = await apiClient.get<Blob>('/enterprise/exports/bank-return', {
      params: { bankId },
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `retorno_banco_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },
  getQaCandidates: () =>
    apiClient.get<QaActionCandidateDto[]>('/enterprise/qa/candidates').then((r) => r.data),
  getQaEvaluations: () =>
    apiClient.get<QaEvaluationDto[]>('/enterprise/qa').then((r) => r.data),
  createQaEvaluation: (payload: {
    portfolioAccountActionId: number;
    greetingScore: number;
    verificationScore: number;
    objectionHandlingScore: number;
    dispositionAccuracyScore: number;
    feedback?: string;
  }) => apiClient.post<QaEvaluationDto>('/enterprise/qa', payload).then((r) => r.data),
  getCommissionRules: () =>
    apiClient.get<CommissionRuleDto[]>('/enterprise/commissions/rules').then((r) => r.data),
  createCommissionRule: (payload: Omit<CommissionRuleDto, 'id' | 'active'>) =>
    apiClient.post<CommissionRuleDto>('/enterprise/commissions/rules', payload).then((r) => r.data),
  deleteCommissionRule: (id: number) => apiClient.delete(`/enterprise/commissions/rules/${id}`),
  calculateCommissions: (from?: string, to?: string) =>
    apiClient
      .get<AgentCommissionSummaryDto[]>('/enterprise/commissions/calculate', {
        params: { from: from || undefined, to: to || undefined },
      })
      .then((r) => r.data),
  getCommissionSettlements: () =>
    apiClient
      .get<CommissionSettlementDto[]>('/enterprise/commissions/settlements')
      .then((r) => r.data),
  closeCommissionPeriod: (payload: {
    periodLabel?: string;
    from: string;
    to: string;
    notes?: string;
  }) =>
    apiClient
      .post<CommissionSettlementDto>('/enterprise/commissions/settlements', payload)
      .then((r) => r.data),
  generatePortalLink: (accountId: number) =>
    apiClient
      .post<{ token: string; relativeUrl: string; expiresAt: string }>(
        `/enterprise/portal/generate-link/${accountId}`,
      )
      .then((r) => r.data),
  getPublicPortal: (token: string) =>
    apiClient.get<PublicDebtorPortalDto>(`/public/portal/${token}`).then((r) => r.data),
  submitPublicPortalPayment: (
    token: string,
    payload: {
      amount: number;
      paymentMethod: PaymentMethod;
      referenceNumber: string;
      evidenceFileName?: string;
      evidenceContentType?: string;
      evidenceDataBase64?: string;
      notes?: string;
    },
  ) =>
    apiClient
      .post<{ receiptNumber: string; status: string }>(`/public/portal/${token}/submit-payment`, payload)
      .then((r) => r.data),
  checkoutPublicPortalOnline: (
    token: string,
    payload: {
      amount: number;
      cardholderName: string;
      cardNumber: string;
      expiryMonth: string;
      expiryYear: string;
      cvv: string;
      gateway?: string;
    },
  ) =>
    apiClient
      .post<{
        receiptNumber: string;
        authorizationCode: string;
        gateway: string;
        status: string;
        amount: number;
        currency: string;
        remainingBalance: number;
      }>(`/public/portal/${token}/checkout-online`, payload)
      .then((r) => r.data),
};
