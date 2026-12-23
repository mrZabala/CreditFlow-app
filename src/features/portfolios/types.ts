import type { PagedRequest } from '@/types/api';
import type {
  CollectionChannel,
  CollectionOutcome,
  PortfolioAccountStatus,
  PortfolioBatchStatus,
  PortfolioCollectionType,
  SplitStrategy,
} from '@/types/enums';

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
  daysPastDue: number;
  status: PortfolioAccountStatus;
  assignedCollectorId?: number | null;
  assignedCollectorName?: string | null;
  assignedAt?: string | null;
  lastActionDate?: string | null;
  nextPromiseDate?: string | null;
  nextPromiseAmount?: number | null;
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
}

export interface AssignPortfolioResponseDto {
  batchId: number;
  assignedTotal: number;
  distribution: CollectorDistributionDto[];
}

export interface ReassignAccountRequestDto {
  newCollectorId: number;
  reason?: string;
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
  attendedClientsCount?: number;
  targetClientsCount?: number;
  pendingCount: number;
  contactedCount: number;
  promiseToPayCount: number;
  paidCount: number;
  overduePromisesCount?: number;
  promisesTodayCount?: number;
  uncontactedCount?: number;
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
}

export type MyPortfolioQuickFilter =
  | ''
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
