import type {
  AgentLiveStatus,
  AgentSpecialty,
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
  RiskLevel,
} from '@/types/enums';

export interface BankDto {
  id: number;
  code: string;
  name: string;
  contactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  defaultCurrency: string;
  notes?: string | null;
  active: boolean;
}

export interface CardCatalogDto {
  id: number;
  bankId: number;
  bankName: string;
  code: string;
  name: string;
  network: string;
  currency: string;
  minLimit: number;
  maxLimit: number;
  annualFee: number;
  interestRate: number;
  requirements?: string | null;
  benefits?: string | null;
  active: boolean;
}

export interface DispositionDto {
  id: number;
  categoryId: number;
  categoryName: string;
  code: string;
  name: string;
  isEffectiveContact: boolean;
  requiresCallbackDate: boolean;
  requiresPromiseAmountAndDate: boolean;
  suggestedAccountStatus?: PortfolioAccountStatus | null;
  suggestedLeadStage?: CardLeadStage | null;
  sortOrder: number;
  active: boolean;
}

export interface DispositionCategoryDto {
  id: number;
  code: string;
  name: string;
  scope: DispositionScope;
  sortOrder: number;
  active: boolean;
  dispositions: DispositionDto[];
}

export interface ContactTemplateDto {
  id: number;
  code: string;
  name: string;
  channel: ContactTemplateChannel;
  scope: DispositionScope;
  subject?: string | null;
  body: string;
  active: boolean;
}

export interface ClientPhoneDto {
  id: number;
  clientId: number;
  phoneNumber: string;
  type: PhoneType;
  status: PhoneStatus;
  relationship?: string | null;
  isPrimary: boolean;
  isWhatsAppEnabled: boolean;
  isVerified: boolean;
  attemptCount: number;
  successfulContacts: number;
  lastAttemptAt?: string | null;
  notes?: string | null;
}

export interface Client360ListItemDto {
  id: number;
  documentNumber: string;
  fullName: string;
  phone: string;
  email: string;
  riskLevel: RiskLevel;
  hasPreapprovedCard: boolean;
  preapprovedCardName?: string | null;
  preapprovedLimit?: number | null;
  activeAccountsCount: number;
  totalRemainingDebt: number;
  maxDaysPastDue: number;
  activeCardLeadsCount: number;
}

export interface BpoPortfolioAccountDto {
  id: number;
  portfolioBatchId: number;
  bankId?: number | null;
  clientId?: number | null;
  batchCode: string;
  batchName: string;
  sourceEntity: string;
  currency: string;
  externalAccountNumber: string;
  documentNumber: string;
  debtorName: string;
  phone: string;
  productName?: string | null;
  totalDebt: number;
  paidAmount: number;
  remainingBalance: number;
  daysPastDue: number;
  status: PortfolioAccountStatus;
  refusalReason?: string | null;
  escalatedAt?: string | null;
  assignedCollectorId?: number | null;
  assignedCollectorName?: string | null;
  lastActionDate?: string | null;
  nextCallbackDate?: string | null;
  nextPromiseDate?: string | null;
  nextPromiseAmount?: number | null;
  notes?: string | null;
}

export interface CardLeadDto {
  id: number;
  clientId: number;
  clientName: string;
  clientDocumentNumber: string;
  clientPhone: string;
  bankId?: number | null;
  bankName?: string | null;
  cardCatalogId?: number | null;
  cardCatalogName?: string | null;
  assignedAgentId?: number | null;
  assignedAgentName?: string | null;
  stage: CardLeadStage;
  preapprovedLimit?: number | null;
  approvedLimit?: number | null;
  source: string;
  nextCallbackAt?: string | null;
  lastInteractionAt?: string | null;
  closedAt?: string | null;
  rejectionReason?: string | null;
  notes?: string | null;
  isValidatedBySupervisor: boolean;
  validatedByName?: string | null;
  validatedAt?: string | null;
  creationDate: string;
}

export interface Client360Dto {
  id: number;
  documentNumber: string;
  externalBankClientId?: string | null;
  fullName: string;
  photoUrl?: string | null;
  phone: string;
  email: string;
  address: string;
  monthlyIncome: number;
  creditLimit: number;
  riskLevel: RiskLevel;
  hasPreapprovedCard: boolean;
  preapprovedCardCatalogId?: number | null;
  preapprovedCardName?: string | null;
  preapprovedLimit?: number | null;
  totalDebt: number;
  totalReconciledPaid: number;
  totalReportedPending: number;
  totalInteractions: number;
  effectiveContactsCount: number;
  previousPromisesCount: number;
  brokenPromisesCount: number;
  phones: ClientPhoneDto[];
  accounts: BpoPortfolioAccountDto[];
  cardLeads: CardLeadDto[];
}

export interface ClientInteractionGridItemDto {
  id: number;
  portfolioAccountId: number;
  externalAccountNumber: string;
  bankName?: string | null;
  actionDate: string;
  channel: CollectionChannel;
  outcome: CollectionOutcome;
  resultingStatus: PortfolioAccountStatus;
  phoneUsed?: string | null;
  phoneStatusAtAction?: PhoneStatus | null;
  callDurationSeconds?: number | null;
  recordingUrl?: string | null;
  dispositionCategoryId?: number | null;
  dispositionCategoryName?: string | null;
  dispositionId?: number | null;
  dispositionName?: string | null;
  callbackScheduledAt?: string | null;
  promiseDate?: string | null;
  promisedAmount?: number | null;
  notes: string;
  createdByUserId: number;
  agentName: string;
}

export interface ReportedPaymentDto {
  id: number;
  portfolioAccountId: number;
  debtorName?: string | null;
  externalAccountNumber?: string | null;
  receiptNumber: string;
  paymentDate: string;
  amount: number;
  paymentMethod: PaymentMethod;
  referenceNumber?: string | null;
  notes?: string | null;
  reconciliationStatus: PaymentReconciliationStatus;
  approvedByName?: string | null;
  approvedAt?: string | null;
  rejectionReason?: string | null;
  createdBy: string;
}

export interface MyDayQueueDto {
  generatedAt: string;
  reconciledRecoveryThisMonth: number;
  reportedPendingThisMonth: number;
  cardsActivatedThisMonth: number;
  actionsToday: number;
  callbacksToday: BpoPortfolioAccountDto[];
  promisesDueOrOverdue: BpoPortfolioAccountDto[];
  criticalDelinquencyAccounts: BpoPortfolioAccountDto[];
  priorityCardLeads: CardLeadDto[];
}

export interface BpoKpiReportDto {
  totalReconciledRecovery: number;
  totalReportedPending: number;
  contactRate: number;
  promiseFulfillmentRate: number;
  totalCardLeads: number;
  cardsActivated: number;
  cardConversionRate: number;
  recoveryByBucket: Array<{
    bucket: string;
    accountsCount: number;
    totalDebt: number;
    reconciledRecovered: number;
    recoveryRate: number;
  }>;
  agentRanking: Array<{
    agentId: number;
    agentName: string;
    specialty: AgentSpecialty;
    totalActions: number;
    effectiveContacts: number;
    contactRate: number;
    reconciledRecovered: number;
    reportedPending: number;
    cardsActivated: number;
    cardConversionRate: number;
  }>;
}

export interface LiveAgentStatusItemDto {
  userId: number;
  fullName: string;
  username: string;
  role: string;
  specialty: AgentSpecialty;
  teamName?: string | null;
  liveStatus: AgentLiveStatus;
  liveStatusUpdatedAt?: string | null;
}
