export interface PortfolioSummaryDto {
  totalCapitalPlaced: number;
  currentOutstandingBalance: number;
  totalOverdue: number;
  totalCollected: number;
  activeLoans: number;
  paidLoans: number;
  overdueLoans: number;
}

export interface AgingBucketDto {
  bucket: string;
  balance: number;
  loanCount: number;
}

export interface CollectorPerformanceDto {
  collector: string;
  actions: number;
  promisesToPay: number;
  fulfilledPromises: number;
  fulfillmentPercentage: number;
}
