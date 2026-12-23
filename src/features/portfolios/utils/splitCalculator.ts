import type { CollectorOptionDto } from '@/features/users/types';

export interface SplitPreviewRow {
  collectorId: number;
  collectorName: string;
  username: string;
  currentLoad: number;
  willReceiveAccounts: number;
  estimatedDebt: number;
  projectedTotalLoad: number;
}

/**
 * Deterministic equal-split distribution calculator.
 * Example: 103 accounts across 4 collectors -> 26, 26, 26, 25 (sum = 103).
 */
export function calculateEqualSplitPreview(
  totalAccounts: number,
  totalDebt: number,
  selectedCollectors: CollectorOptionDto[],
): SplitPreviewRow[] {
  const count = selectedCollectors.length;
  if (count === 0 || totalAccounts <= 0) {
    return selectedCollectors.map((c) => ({
      collectorId: c.id,
      collectorName: c.fullName,
      username: c.username,
      currentLoad: c.activeAssignedAccounts,
      willReceiveAccounts: 0,
      estimatedDebt: 0,
      projectedTotalLoad: c.activeAssignedAccounts,
    }));
  }

  const baseShare = Math.floor(totalAccounts / count);
  const remainder = totalAccounts % count;
  const avgDebtPerAccount = totalAccounts > 0 ? totalDebt / totalAccounts : 0;

  return selectedCollectors.map((collector, index) => {
    const share = baseShare + (index < remainder ? 1 : 0);
    return {
      collectorId: collector.id,
      collectorName: collector.fullName,
      username: collector.username,
      currentLoad: collector.activeAssignedAccounts,
      willReceiveAccounts: share,
      estimatedDebt: Math.round(share * avgDebtPerAccount * 100) / 100,
      projectedTotalLoad: collector.activeAssignedAccounts + share,
    };
  });
}

export const ACCEPTED_PORTFOLIO_EXTENSIONS = ['.csv', '.xlsx', '.xls', '.txt', '.pdf'] as const;
export const ACCEPTED_PORTFOLIO_MIME_INPUT = '.csv,.xlsx,.xls,.txt,.pdf';

export function isSupportedPortfolioFile(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return ACCEPTED_PORTFOLIO_EXTENSIONS.some((ext) => lower.endsWith(ext));
}
