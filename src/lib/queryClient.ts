import { QueryClient } from '@tanstack/react-query';
import { isApiError } from '@/lib/errorNormalizer';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          if (isApiError(error)) {
            // Do not retry client errors (4xx) or canceled requests
            if (error.status >= 400 && error.status < 500) return false;
            if (error.code === 'ERR_CANCELED') return false;
          }
          return failureCount < 2;
        },
      },
      mutations: {
        retry: false,
      },
    },
  });
}

export const queryClient = createQueryClient();
