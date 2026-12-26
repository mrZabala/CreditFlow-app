import { apiClient } from '@/lib/axios';
import type { PagedResponse } from '@/types/api';
import type {
  AgentLiveStatus,
  CardLeadStage,
  CollectionChannel,
  CollectionOutcome,
  ContactTemplateChannel,
  DispositionScope,
  PaymentMethod,
  PaymentReconciliationStatus,
  PhoneStatus,
  PhoneType,
  PortfolioAccountStatus,
} from '@/types/enums';
import type {
  BankDto,
  BpoKpiReportDto,
  BpoPortfolioAccountDto,
  CardCatalogDto,
  CardLeadDto,
  Client360Dto,
  Client360ListItemDto,
  ClientInteractionGridItemDto,
  ClientPhoneDto,
  ContactTemplateDto,
  DispositionCategoryDto,
  LiveAgentStatusItemDto,
  MyDayQueueDto,
  ReportedPaymentDto,
} from './types';

export const bpoApi = {
  // Banks
  getBanks: () => apiClient.get<BankDto[]>('/banks').then((r) => r.data),
  createBank: (payload: Omit<BankDto, 'id'>) =>
    apiClient.post<BankDto>('/banks', payload).then((r) => r.data),
  deleteBank: (id: number) => apiClient.delete(`/banks/${id}`),

  // Card Catalog
  getCardCatalog: (bankId?: number) =>
    apiClient.get<CardCatalogDto[]>('/card-catalog', { params: { bankId } }).then((r) => r.data),
  createCardCatalog: (payload: Omit<CardCatalogDto, 'id' | 'bankName'>) =>
    apiClient.post<CardCatalogDto>('/card-catalog', payload).then((r) => r.data),
  deleteCardCatalog: (id: number) => apiClient.delete(`/card-catalog/${id}`),

  // Dispositions
  getDispositions: (scope?: DispositionScope) =>
    apiClient
      .get<DispositionCategoryDto[]>('/dispositions', { params: { scope } })
      .then((r) => r.data),
  createDispositionCategory: (payload: {
    code: string;
    name: string;
    scope: DispositionScope;
    sortOrder: number;
  }) => apiClient.post('/dispositions/categories', payload).then((r) => r.data),
  createDisposition: (payload: {
    categoryId: number;
    code: string;
    name: string;
    isEffectiveContact: boolean;
    requiresCallbackDate: boolean;
    requiresPromiseAmountAndDate: boolean;
    suggestedAccountStatus?: PortfolioAccountStatus;
    sortOrder: number;
  }) => apiClient.post('/dispositions', payload).then((r) => r.data),
  deleteDisposition: (id: number) => apiClient.delete(`/dispositions/${id}`),

  // Contact Templates
  getContactTemplates: (channel?: ContactTemplateChannel) =>
    apiClient
      .get<ContactTemplateDto[]>('/contact-templates', { params: { channel } })
      .then((r) => r.data),
  createContactTemplate: (payload: Omit<ContactTemplateDto, 'id'>) =>
    apiClient.post<ContactTemplateDto>('/contact-templates', payload).then((r) => r.data),
  deleteContactTemplate: (id: number) => apiClient.delete(`/contact-templates/${id}`),

  // Client 360°, Phones & Interactions DataGrid
  getClients360Paged: (params: {
    pageNumber?: number;
    pageSize?: number;
    search?: string;
    onlyPreapproved?: boolean;
  }) =>
    apiClient
      .get<PagedResponse<Client360ListItemDto>>('/clients/360', { params })
      .then((r) => r.data),
  getClient360: (clientId: number) =>
    apiClient.get<Client360Dto>(`/clients/${clientId}/360`).then((r) => r.data),
  addClientPhone: (
    clientId: number,
    payload: {
      phoneNumber: string;
      type: PhoneType;
      status: PhoneStatus;
      relationship?: string;
      isPrimary?: boolean;
      isWhatsAppEnabled?: boolean;
      notes?: string;
    },
  ) => apiClient.post<ClientPhoneDto>(`/clients/${clientId}/phones`, payload).then((r) => r.data),
  updateClientPhoneStatus: (
    clientId: number,
    phoneId: number,
    payload: {
      status: PhoneStatus;
      relationship?: string;
      notes?: string;
      recordAttempt?: boolean;
      isPrimary?: boolean;
    },
  ) =>
    apiClient
      .patch<ClientPhoneDto>(`/clients/${clientId}/phones/${phoneId}/status`, payload)
      .then((r) => r.data),
  getClientInteractions: (
    clientId: number,
    params: {
      pageNumber?: number;
      pageSize?: number;
      channel?: CollectionChannel;
      dispositionId?: number;
      search?: string;
      sortBy?: string;
      sortDesc?: boolean;
    },
  ) =>
    apiClient
      .get<PagedResponse<ClientInteractionGridItemDto>>(`/clients/${clientId}/interactions`, {
        params,
      })
      .then((r) => r.data),
  createCrossSellLead: (clientId: number, cardCatalogId?: number, notes?: string) =>
    apiClient
      .post<CardLeadDto>(`/clients/${clientId}/cross-sell`, null, {
        params: { cardCatalogId, notes },
      })
      .then((r) => r.data),

  // Account Actions & Payment Reconciliation & Escalations
  logAccountAction: (
    accountId: number,
    payload: {
      channel: CollectionChannel;
      outcome: CollectionOutcome;
      newStatus: PortfolioAccountStatus;
      phoneUsed?: string;
      phoneStatusAtAction?: PhoneStatus;
      callDurationSeconds?: number;
      dispositionCategoryId?: number;
      dispositionId?: number;
      callbackScheduledAt?: string;
      promiseDate?: string;
      promisedAmount?: number;
      notes: string;
    },
  ) => apiClient.post(`/portfolios/accounts/${accountId}/actions`, payload).then((r) => r.data),
  reportAccountPayment: (
    accountId: number,
    payload: {
      amount: number;
      paymentMethod: PaymentMethod;
      paymentDate?: string;
      referenceNumber?: string;
      evidenceFileName?: string;
      evidenceContentType?: string;
      evidenceDataBase64?: string;
      notes?: string;
    },
  ) => apiClient.post(`/portfolios/accounts/${accountId}/payments`, payload).then((r) => r.data),
  getReportedPayments: (status?: PaymentReconciliationStatus) =>
    apiClient
      .get<ReportedPaymentDto[]>('/portfolios/payments/reported', { params: { status } })
      .then((r) => r.data),
  reconcilePayment: (paymentId: number) =>
    apiClient.post<ReportedPaymentDto>(`/portfolios/payments/${paymentId}/reconcile`).then((r) => r.data),
  rejectReportedPayment: (paymentId: number, reason: string) =>
    apiClient
      .post<ReportedPaymentDto>(`/portfolios/payments/${paymentId}/reject`, { reason })
      .then((r) => r.data),
  getEscalations: () =>
    apiClient.get<BpoPortfolioAccountDto[]>('/portfolios/escalations').then((r) => r.data),
  reopenAccount: (accountId: number, reason: string) =>
    apiClient
      .post(`/portfolios/accounts/${accountId}/reopen`, { targetStatus: 2, reason })
      .then((r) => r.data),

  // Card Leads Pipeline
  getCardLeads: (params?: {
    stage?: CardLeadStage;
    bankId?: number;
    assignedAgentId?: number;
    search?: string;
  }) => apiClient.get<CardLeadDto[]>('/card-leads', { params }).then((r) => r.data),
  createCardLead: (payload: {
    clientId: number;
    bankId?: number;
    cardCatalogId?: number;
    assignedAgentId?: number;
    preapprovedLimit?: number;
    source?: string;
    notes?: string;
  }) => apiClient.post<CardLeadDto>('/card-leads', payload).then((r) => r.data),
  moveCardLeadStage: (
    leadId: number,
    payload: {
      stage: CardLeadStage;
      approvedLimit?: number;
      nextCallbackAt?: string;
      rejectionReason?: string;
      notes?: string;
    },
  ) => apiClient.patch<CardLeadDto>(`/card-leads/${leadId}/stage`, payload).then((r) => r.data),
  assignCardLead: (leadId: number, agentId: number) =>
    apiClient.patch<CardLeadDto>(`/card-leads/${leadId}/assign`, { agentId }).then((r) => r.data),
  bulkAssignCardLeads: (leadIds: number[], agentIds: number[]) =>
    apiClient
      .post<{ assignedCount: number }>('/card-leads/assign-bulk', { leadIds, agentIds })
      .then((r) => r.data),
  validateCardLead: (leadId: number) =>
    apiClient.post<CardLeadDto>(`/card-leads/${leadId}/validate`).then((r) => r.data),

  // Mi Día, WFM Live & BPO KPIs
  getMyDayQueue: () => apiClient.get<MyDayQueueDto>('/work-queue/my-day').then((r) => r.data),
  updateMyLiveStatus: (liveStatus: AgentLiveStatus) =>
    apiClient
      .patch<LiveAgentStatusItemDto>('/attendance/live-status', { liveStatus })
      .then((r) => r.data),
  getLiveTeamBoard: () =>
    apiClient.get<LiveAgentStatusItemDto[]>('/attendance/live-board').then((r) => r.data),
  getBpoKpis: (from?: string, to?: string) =>
    apiClient.get<BpoKpiReportDto>('/reports/bpo-kpis', { params: { from, to } }).then((r) => r.data),
};
