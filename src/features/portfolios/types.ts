import type { PagedRequest } from '@/types/api';
import type {
  CollectionChannel,
  CollectionOutcome,
  InstallmentStatus,
  PaymentMethod,
  PortfolioAccountStatus,
  PortfolioBatchStatus,
  PortfolioCollectionType,
  SplitStrategy,
} from '@/types/enums';

export enum CaseLifecycleStatus {
  New = 1,
  InProgress = 2,
  Managed = 3,
  Completed = 4,
  WrittenOff = 5,
  Returned = 6,
}

export const CASE_LIFECYCLE_LABELS: Record<CaseLifecycleStatus, string> = {
  [CaseLifecycleStatus.New]: 'Nuevo',
  [CaseLifecycleStatus.InProgress]: 'Trabajando',
  [CaseLifecycleStatus.Managed]: 'Gestionado',
  [CaseLifecycleStatus.Completed]: 'Completado',
  [CaseLifecycleStatus.WrittenOff]: 'Castigado',
  [CaseLifecycleStatus.Returned]: 'Devuelto - Solo Supervisor',
};

export enum PaymentPlanFrequency {
  Weekly = 1,
  Biweekly = 2,
  Monthly = 3,
}

export enum PaymentPlanStatus {
  Active = 1,
  Completed = 2,
  Defaulted = 3,
  Cancelled = 4,
  PendingApproval = 5,
  Broken = 6,
}

export const PAYMENT_PLAN_STATUS_LABELS: Record<PaymentPlanStatus, string> = {
  [PaymentPlanStatus.Active]: 'Activo',
  [PaymentPlanStatus.Completed]: 'Completado',
  [PaymentPlanStatus.Defaulted]: 'En Mora',
  [PaymentPlanStatus.Cancelled]: 'Cancelado',
  [PaymentPlanStatus.PendingApproval]: 'Pendiente de Aprobación',
  [PaymentPlanStatus.Broken]: 'Incumplido (Roto)',
};

export const PAYMENT_PLAN_FREQUENCY_LABELS: Record<PaymentPlanFrequency, string> = {
  [PaymentPlanFrequency.Weekly]: 'Semanal',
  [PaymentPlanFrequency.Biweekly]: 'Quincenal',
  [PaymentPlanFrequency.Monthly]: 'Mensual',
};

export type PortfolioCurrency = 'DOP' | 'USD' | 'EUR';

export const PORTFOLIO_CURRENCY_OPTIONS: { value: PortfolioCurrency; label: string }[] = [
  { value: 'DOP', label: 'DOP — Peso Dominicano (RD$)' },
  { value: 'USD', label: 'USD — Dólar Estadounidense (US$)' },
  { value: 'EUR', label: 'EUR — Euro (€)' },
];

export interface PortfolioColumnMapping {
  documentNumber?: string;
  debtorName?: string;
  externalAccountNumber?: string;
  phone?: string;
  secondaryPhone?: string;
  email?: string;
  address?: string;
  productName?: string;
  principalBalance?: string;
  interestBalance?: string;
  lateFeeBalance?: string;
  totalDebt?: string;
  daysPastDue?: string;
}

export const CANONICAL_MAPPING_FIELDS: {
  key: keyof PortfolioColumnMapping;
  label: string;
  required?: boolean;
}[] = [
  { key: 'debtorName', label: 'Nombre del titular / deudor', required: true },
  { key: 'documentNumber', label: 'Cédula / RNC / Pasaporte' },
  { key: 'externalAccountNumber', label: 'No. Cuenta / Tarjeta / Contrato' },
  { key: 'totalDebt', label: 'Deuda / Balance total', required: true },
  { key: 'phone', label: 'Teléfono principal' },
  { key: 'secondaryPhone', label: 'Teléfono secundario' },
  { key: 'email', label: 'Correo electrónico' },
  { key: 'address', label: 'Dirección' },
  { key: 'productName', label: 'Producto / Tipo tarjeta / Servicio' },
  { key: 'daysPastDue', label: 'Días de atraso' },
  { key: 'principalBalance', label: 'Capital' },
  { key: 'interestBalance', label: 'Intereses' },
  { key: 'lateFeeBalance', label: 'Mora / Cargos' },
];

export interface PortfolioMappingTemplateDto {
  id: number;
  name: string;
  sourceEntity: string;
  currency: PortfolioCurrency;
  columnMapping: PortfolioColumnMapping;
}

export interface CollectorDistributionDto {
  collectorId: number;
  collectorName: string;
  collectorUsername: string;
  assignedAccounts: number;
  contactedAccounts: number;
  paidAccounts: number;
  assignedDebt: number;
  recoveredAmount: number;
}

export interface PortfolioBatchDto {
  id: number;
  batchCode: string;
  name: string;
  sourceEntity: string;
  currency?: string;
  collectionType: PortfolioCollectionType;
  fileName: string;
  fileType: string;
  totalRecords: number;
  validRecords: number;
  invalidRecords: number;
  assignedRecords: number;
  unassignedRecords: number;
  totalDebtAmount: number;
  recoveredAmount: number;
  status: PortfolioBatchStatus;
  importedBy: string;
  creationDate: string;
  collectorDistribution?: CollectorDistributionDto[];
}

export interface PortfolioPreviewRowDto {
  rowNumber: number;
  documentNumber: string;
  debtorName: string;
  externalAccountNumber: string;
  phone: string;
  totalDebt: number;
  daysPastDue: number;
  productName?: string | null;
  extraData?: Record<string, string>;
  isValid: boolean;
  validationError?: string | null;
}

export interface PortfolioPreviewResponseDto {
  fileName: string;
  fileType: string;
  totalRowsDetected: number;
  validRows: number;
  duplicateRows: number;
  invalidRows: number;
  totalDebtAmount: number;
  detectedColumns: string[];
  suggestedMapping?: PortfolioColumnMapping;
  sampleRows: PortfolioPreviewRowDto[];
  warnings: string[];
}

export interface PortfolioAccountDto {
  id: number;
  portfolioBatchId: number;
  batchCode: string;
  batchName: string;
  sourceEntity: string;
  currency?: string;
  collectionType: PortfolioCollectionType;
  externalAccountNumber: string;
  documentNumber: string;
  debtorName: string;
  phone: string;
  secondaryPhone?: string | null;
  email?: string | null;
  address?: string | null;
  productName?: string | null;
  principalBalance: number;
  interestBalance: number;
  lateFeeBalance: number;
  totalDebt: number;
  paidAmount?: number;
  remainingBalance?: number;
  daysPastDue: number;
  status: PortfolioAccountStatus;
  lifecycleStatus?: CaseLifecycleStatus;
  returnedAt?: string | null;
  returnedReason?: string | null;
  reopenedAt?: string | null;
  reopenedBy?: string | null;
  reopenReason?: string | null;
  assignedCollectorId?: number | null;
  assignedCollectorName?: string | null;
  assignedAt?: string | null;
  lastActionDate?: string | null;
  nextPromiseDate?: string | null;
  nextPromiseAmount?: number | null;
  hasActivePaymentPlan?: boolean;
  nextPlanDueDate?: string | null;
  nextPlanInstallmentAmount?: number | null;
  notes?: string | null;
  extraData?: Record<string, string>;
}

export interface PortfolioAccountActionDto {
  id: number;
  portfolioAccountId: number;
  actionDate: string;
  channel: CollectionChannel;
  outcome: CollectionOutcome;
  resultingStatus: PortfolioAccountStatus;
  notes: string;
  promiseDate?: string | null;
  promisedAmount?: number | null;
  createdBy: string;
}

export interface AssignPortfolioRequestDto {
  collectorIds: number[];
  strategy: SplitStrategy;
  onlyUnassigned?: boolean;
  maxAccountsToAssign?: number | null;
  accountIds?: number[];
}

export interface AssignPortfolioResponseDto {
  batchId: number;
  assignedTotal: number;
  distribution: CollectorDistributionDto[];
}

export interface ReassignAccountRequestDto {
  collectorId: number;
}

export interface BulkReassignAccountsRequestDto {
  accountIds: number[];
  collectorId: number;
}

export interface CreatePaymentPlanRequestDto {
  agreedTotalAmount: number;
  downPaymentAmount: number;
  installmentsCount: number;
  frequency: PaymentPlanFrequency;
  firstDueDate: string;
  notes?: string | null;
}

export interface PortfolioPaymentPlanInstallmentDto {
  id: number;
  installmentNumber: number;
  dueDate: string;
  scheduledAmount: number;
  paidAmount: number;
  remainingAmount: number;
  paidDate?: string | null;
  status: InstallmentStatus;
}

export interface PortfolioPaymentPlanDto {
  id: number;
  portfolioAccountId: number;
  debtorName?: string;
  externalAccountNumber?: string;
  currency?: string;
  agreedTotalAmount: number;
  downPaymentAmount: number;
  discountAmount?: number;
  discountPercentage?: number;
  installmentsCount: number;
  frequency: PaymentPlanFrequency;
  firstDueDate: string;
  status: PaymentPlanStatus;
  approvedBy?: string | null;
  approvedAt?: string | null;
  rejectionReason?: string | null;
  notes?: string | null;
  creationDate: string;
  createdBy: string;
  installments: PortfolioPaymentPlanInstallmentDto[];
}

export interface RegisterAccountPaymentRequestDto {
  amount: number;
  paymentMethod: PaymentMethod;
  paymentDate?: string | null;
  referenceNumber?: string | null;
  idempotencyKey?: string | null;
  evidenceFileName?: string | null;
  evidenceContentType?: string | null;
  evidenceDataBase64?: string | null;
  notes?: string | null;
}

export interface PortfolioAccountPaymentDto {
  id: number;
  portfolioAccountId: number;
  paymentPlanId?: number | null;
  receiptNumber: string;
  paymentDate: string;
  amount: number;
  paymentMethod: PaymentMethod;
  referenceNumber?: string | null;
  evidenceFileName?: string | null;
  evidenceContentType?: string | null;
  evidenceDataBase64?: string | null;
  notes?: string | null;
  isReversed: boolean;
  reversalReason?: string | null;
  reversedAt?: string | null;
  createdBy: string;
}

export interface TransitionCaseStatusRequestDto {
  newStatus: CaseLifecycleStatus;
  reason?: string | null;
}

export interface ReopenCaseRequestDto {
  targetStatus: CaseLifecycleStatus;
  reason: string;
}

export interface PortfolioAuditLogDto {
  id: number;
  portfolioAccountId?: number | null;
  debtorName?: string | null;
  actionType: string;
  previousValue?: string | null;
  newValue?: string | null;
  reason: string;
  performedBy: string;
  performedAt: string;
}

export interface StaleCaseAlertDto {
  portfolioAccountId: number;
  debtorName: string;
  externalAccountNumber: string;
  assignedCollectorName?: string | null;
  remainingBalance: number;
  currency: string;
  lastActionDate?: string | null;
  daysWithoutContact: number;
  lifecycleStatus: CaseLifecycleStatus;
}

export interface UpcomingPlanInstallmentAlertDto {
  installmentId: number;
  paymentPlanId: number;
  portfolioAccountId: number;
  debtorName: string;
  externalAccountNumber: string;
  currency: string;
  installmentNumber: number;
  dueDate: string;
  scheduledAmount: number;
  remainingAmount: number;
  isOverdue: boolean;
}

export interface LogAccountActionRequestDto {
  channel: CollectionChannel;
  outcome: CollectionOutcome;
  newStatus: PortfolioAccountStatus;
  notes: string;
  promiseDate?: string | null;
  promisedAmount?: number | null;
}

export interface MyPortfolioSummaryDto {
  totalAssigned: number;
  newCount?: number;
  inProgressCount?: number;
  managedCount?: number;
  completedCount?: number;
  writtenOffCount?: number;
  returnedCount?: number;
  attendedClientsCount?: number;
  targetClientsCount?: number;
  pendingCount: number;
  contactedCount: number;
  promiseToPayCount: number;
  inPaymentProcessCount?: number;
  paidCount: number;
  overduePromisesCount?: number;
  promisesTodayCount?: number;
  uncontactedCount?: number;
  effectivenessRate?: number;
  collectorMaxDiscountPercentage?: number;
  totalAssignedDebt: number;
  recoveredAmount: number;
  collectionGoalAmount?: number;
  goalCompletionPercentage?: number;
  goalDueDate?: string | null;
  daysRemaining?: number | null;
  currency?: string;
  teamName?: string | null;
  supervisorName?: string | null;
  actionsToday: number;
  upcomingPlanInstallments?: UpcomingPlanInstallmentAlertDto[];
}

export type MyPortfolioQuickFilter =
  | ''
  | 'new'
  | 'in_progress'
  | 'managed'
  | 'in_payment'
  | 'completed'
  | 'written_off'
  | 'returned'
  | 'overdue_promises'
  | 'pending_today'
  | 'promises'
  | 'uncontacted'
  | 'paid';

export interface MyPortfolioQueueParams extends PagedRequest {
  status?: PortfolioAccountStatus;
  quickFilter?: MyPortfolioQuickFilter;
}

export interface MyPortfolioQueueDto {
  summary: MyPortfolioSummaryDto;
  accounts: {
    items: PortfolioAccountDto[];
    pageNumber: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
}

export interface PortfolioBatchesPagedParams extends PagedRequest {
  collectionType?: PortfolioCollectionType;
  status?: PortfolioBatchStatus;
  sourceEntity?: string;
}

export interface PortfolioAccountsPagedParams extends PagedRequest {
  status?: PortfolioAccountStatus;
  collectorId?: number;
  unassignedOnly?: boolean;
  collectionType?: PortfolioCollectionType;
  batchId?: number;
}
