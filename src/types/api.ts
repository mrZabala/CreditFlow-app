export interface ApiError {
  status: number;
  code?: string;
  message: string;
  details?: Record<string, string[]>;
  traceId?: string;
  isNetworkError?: boolean;
}

export interface PagedRequest {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
  sortBy?: string;
  sortDescending?: boolean;
}

export interface PagedResponse<T> {
  items: T[];
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}
