import { BellOff, ServerCog } from 'lucide-react';
import { Card } from '@/components/common/Card';
import { PageHeader } from '@/components/common/States';

export function NotificationsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Notificaciones"
        description="Centro de historial y alertas de vencimiento de CreditFlow."
      />

      <Card>
        <div className="flex flex-col items-center justify-center py-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
            <BellOff className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
            Módulo pendiente de endpoints en el backend
          </h2>
          <p className="mt-2 max-w-xl text-sm text-slate-600 dark:text-slate-300">
            Aunque la tabla <code className="font-mono text-xs">notifications.NotificationLogs</code>{' '}
            ya existe en la migración <code className="font-mono text-xs">ProductionClosure</code>,
            la API ASP.NET Core aún no expone un controlador{' '}
            <code className="font-mono text-xs">NotificationsController</code>. Para mantener
            integridad de datos reales, esta vista no genera notificaciones ficticias.
          </p>

          <div className="mt-6 w-full max-w-xl rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-xs dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200">
              <ServerCog className="h-4 w-4 text-emerald-600" />
              Endpoints requeridos en backend para habilitar esta vista:
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-5 font-mono text-slate-600 dark:text-slate-400">
              <li>GET /api/notifications/paged</li>
              <li>GET /api/notifications/unread-count</li>
              <li>PATCH /api/notifications/{'{id}'}/read</li>
            </ul>
          </div>
        </div>
      </Card>
    </div>
  );
}
