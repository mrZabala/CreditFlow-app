import { apiClient } from '@/lib/axios';
import type {
  AgingBucketDto,
  CollectorPerformanceDto,
  PortfolioSummaryDto,
} from '@/features/reports/types';

export const reportsApi = {
  getPortfolioSummary: async (signal?: AbortSignal): Promise<PortfolioSummaryDto> => {
    const { data } = await apiClient.get<PortfolioSummaryDto>('/reports/portfolio-summary', {
      signal,
    });
    return data;
  },

  getAging: async (signal?: AbortSignal): Promise<AgingBucketDto[]> => {
    const { data } = await apiClient.get<AgingBucketDto[]>('/reports/aging', { signal });
    return data;
  },

  getCollectorPerformance: async (signal?: AbortSignal): Promise<CollectorPerformanceDto[]> => {
    const { data } = await apiClient.get<CollectorPerformanceDto[]>(
      '/reports/collector-performance',
      { signal },
    );
    return data;
  },
};
