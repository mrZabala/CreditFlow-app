import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bpoApi } from './api';
import type {
  AgentLiveStatus,
  CardLeadStage,
  CollectionChannel,
  ContactTemplateChannel,
  DispositionScope,
  PaymentReconciliationStatus,
} from '@/types/enums';

export const useBanks = () => useQuery({ queryKey: ['bpo', 'banks'], queryFn: bpoApi.getBanks });
export const useCardCatalog = (bankId?: number) =>
  useQuery({ queryKey: ['bpo', 'card-catalog', bankId], queryFn: () => bpoApi.getCardCatalog(bankId) });
export const useDispositions = (scope?: DispositionScope) =>
  useQuery({ queryKey: ['bpo', 'dispositions', scope], queryFn: () => bpoApi.getDispositions(scope) });
export const useContactTemplates = (channel?: ContactTemplateChannel) =>
  useQuery({
    queryKey: ['bpo', 'contact-templates', channel],
    queryFn: () => bpoApi.getContactTemplates(channel),
  });

export const useClients360Paged = (params: {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
  onlyPreapproved?: boolean;
}) =>
  useQuery({
    queryKey: ['bpo', 'clients-360', params],
    queryFn: () => bpoApi.getClients360Paged(params),
  });

export const useClient360 = (clientId: number) =>
  useQuery({
    queryKey: ['bpo', 'client-360', clientId],
    queryFn: () => bpoApi.getClient360(clientId),
    enabled: clientId > 0,
  });

export const useClientInteractions = (
  clientId: number,
  params: {
    pageNumber?: number;
    pageSize?: number;
    channel?: CollectionChannel;
    dispositionId?: number;
    search?: string;
    sortBy?: string;
    sortDesc?: boolean;
  },
) =>
  useQuery({
    queryKey: ['bpo', 'client-interactions', clientId, params],
    queryFn: () => bpoApi.getClientInteractions(clientId, params),
    enabled: clientId > 0,
  });

export const useCardLeads = (params?: {
  stage?: CardLeadStage;
  bankId?: number;
  assignedAgentId?: number;
  search?: string;
}) =>
  useQuery({
    queryKey: ['bpo', 'card-leads', params],
    queryFn: () => bpoApi.getCardLeads(params),
  });

export const useMyDayQueue = (enabled = true) =>
  useQuery({
    queryKey: ['bpo', 'my-day'],
    queryFn: bpoApi.getMyDayQueue,
    enabled,
  });

export const useReportedPayments = (status?: PaymentReconciliationStatus, enabled = true) =>
  useQuery({
    queryKey: ['bpo', 'reported-payments', status],
    queryFn: () => bpoApi.getReportedPayments(status),
    enabled,
  });

export const useEscalations = (enabled = true) =>
  useQuery({
    queryKey: ['bpo', 'escalations'],
    queryFn: bpoApi.getEscalations,
    enabled,
  });

export const useLiveTeamBoard = (enabled = true) =>
  useQuery({
    queryKey: ['bpo', 'live-board'],
    queryFn: bpoApi.getLiveTeamBoard,
    enabled,
    refetchInterval: 30_000,
  });

export const useBpoKpis = (enabled = true, from?: string, to?: string) =>
  useQuery({
    queryKey: ['bpo', 'kpis', from ?? '', to ?? ''],
    queryFn: () => bpoApi.getBpoKpis(from || undefined, to || undefined),
    enabled,
  });

export const useUpdateLiveStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (status: AgentLiveStatus) => bpoApi.updateMyLiveStatus(status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bpo', 'live-board'] });
    },
  });
};
