import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, CheckCircle2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient as api } from '@/lib/axios';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { PageHeader } from '@/components/common/States';
import { formatDateTime } from '@/utils/formatters';

interface NotificationItem {
  id: number;
  clientId: number;
  loanId?: number | null;
  channel: string;
  recipient: string;
  subject: string;
  message: string;
  status: string;
  isRead: boolean;
  sentAt?: string | null;
  creationDate: string;
  errorMessage?: string | null;
}

interface PagedNotifications {
  items: NotificationItem[];
  pageNumber: number;
  pageSize: number;
  totalCount: number;
}

export function NotificationsPage() {
  const qc = useQueryClient();
  const [pageNumber, setPageNumber] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>('');

  const { data, isLoading, refetch } = useQuery<PagedNotifications>({
    queryKey: ['notifications', 'paged', pageNumber, statusFilter],
    queryFn: async () => {
      const res = await api.get<PagedNotifications>('/notifications/paged', {
        params: { pageNumber, pageSize: 20, status: statusFilter || undefined },
      });
      return res.data;
    },
  });

  const { data: unreadData } = useQuery<{ unreadCount: number }>({
    queryKey: ['notifications', 'unread-count'],
    queryFn: async () => {
      const res = await api.get<{ unreadCount: number }>('/notifications/unread-count');
      return res.data;
    },
  });

  const markReadMutation = useMutation({
    mutationFn: (id: number) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: () => toast.error('No se pudo marcar como leída.'),
  });

  const markAllMutation = useMutation({
    mutationFn: () => api.patch('/notifications/read-all'),
    onSuccess: () => {
      toast.success('Todas las notificaciones marcadas como leídas.');
      qc.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: () => toast.error('No se pudieron actualizar las notificaciones.'),
  });

  const retryMutation = useMutation({
    mutationFn: (id: number) => api.post(`/notifications/${id}/retry`),
    onSuccess: () => {
      toast.success('Notificación reencolada para envío.');
      qc.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: () => toast.error('No se pudo reintentar el envío.'),
  });

  const items = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / 20));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notificaciones"
        description={`Centro de historial y alertas de vencimiento (${unreadData?.unreadCount ?? 0} sin leer).`}
        actions={
          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPageNumber(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="">Todos los estados</option>
              <option value="Queued">En cola</option>
              <option value="Pending">Pendiente</option>
              <option value="Sent">Enviada</option>
              <option value="Read">Leída</option>
              <option value="Failed">Fallida</option>
            </select>
            <Button
              variant="outline"
              onClick={() => void refetch()}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              Actualizar
            </Button>
            <Button
              onClick={() => markAllMutation.mutate()}
              isLoading={markAllMutation.isPending}
              disabled={(unreadData?.unreadCount ?? 0) === 0}
              leftIcon={<CheckCheck className="h-4 w-4" />}
            >
              Marcar todo leído
            </Button>
          </div>
        }
      />

      <Card>
        {isLoading ? (
          <div className="py-10 text-center text-sm text-slate-400">Cargando notificaciones...</div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              <Bell className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
              No hay notificaciones registradas
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Las alertas de cuotas vencidas y eventos del sistema aparecerán aquí.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((n) => (
              <div
                key={n.id}
                className={`flex flex-col gap-2 py-4 sm:flex-row sm:items-start sm:justify-between ${
                  n.isRead ? 'opacity-70' : ''
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {n.subject || 'Notificación del sistema'}
                    </span>
                    <Badge tone={n.status === 'Failed' ? 'danger' : n.isRead ? 'neutral' : 'info'}>
                      {n.status}
                    </Badge>
                    <Badge tone="neutral">{n.channel}</Badge>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{n.message}</p>
                  <p className="text-xs text-slate-400">
                    Destinatario: {n.recipient || 'N/A'} · {formatDateTime(n.creationDate)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {n.status === 'Failed' && (
                    <Button
                      variant="outline"
                      onClick={() => retryMutation.mutate(n.id)}
                      isLoading={retryMutation.isPending}
                      leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                    >
                      Reintentar
                    </Button>
                  )}
                  {!n.isRead && (
                    <Button
                      variant="outline"
                      onClick={() => markReadMutation.mutate(n.id)}
                      leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    >
                      Marcar leída
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800">
            <span>
              Página {pageNumber} de {totalPages} ({totalCount} registros)
            </span>
            <div className="flex gap-2">
              <Button variant="outline" disabled={pageNumber <= 1} onClick={() => setPageNumber((p) => p - 1)}>
                Anterior
              </Button>
              <Button variant="outline" disabled={pageNumber >= totalPages} onClick={() => setPageNumber((p) => p + 1)}>
                Siguiente
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
