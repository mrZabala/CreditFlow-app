import type { CollectionChannel, CollectionOutcome } from '@/types/enums';

export interface CreateCollectionActionDto {
  loanId: number;
  actionDate: string;
  channel: CollectionChannel;
  outcome: CollectionOutcome;
  notes: string;
  promiseDate?: string | null;
  promisedAmount?: number | null;
}

export interface CollectionActionDto extends CreateCollectionActionDto {
  id: number;
}
