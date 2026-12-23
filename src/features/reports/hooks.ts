import { useQuery } from '@tanstack/react-query';
import { reportsApi } from '@/features/reports/api';

export const reportKeys = {
  all: ['reports'] as const,
  portfolioSummary: () => [...reportKeys.all, 'portfolio-summary'] as const,
  aging: () => [...reportKeys.all, 'aging'] as const,
  collectorPerformance: () => [...reportKeys.all, 'collector-performance'] as const,
};

export function usePortfolioSummary(enabled = true) {
  return useQuery({
    queryKey: reportKeys.portfolioSummary(),
    queryFn: ({ signal }) => reportsApi.getPortfolioSummary(signal),
    enabled,
  });
}

export function useAgingReport(enabled = true) {
  return useQuery({
    queryKey: reportKeys.aging(),
    queryFn: ({ signal }) => reportsApi.getAging(signal),
    enabled,
  });
}

export function useCollectorPerformance(enabled = true) {
  return useQuery({
    queryKey: reportKeys.collectorPerformance(),
    queryFn: ({ signal }) => reportsApi.getCollectorPerformance(signal),
    enabled,
  });
}
