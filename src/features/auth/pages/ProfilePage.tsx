import { useState } from 'react';
import { RefreshCw, Shield, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { POLICY_ROLES, SecurityPolicies, hasPermission } from '@/config/permissions';
import { formatDateTime } from '@/utils/formatters';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import { PageHeader } from '@/components/common/States';
import { useAuth } from '@/features/auth/AuthContext';

export function ProfilePage() {
  const { user, tokenExpiresAt, refreshUser } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshUser();
      toast.success('Perfil actualizado desde la API.');
    } catch {
      toast.error('No se pudo actualizar el perfil.');
    } finally {
      setRefreshing(false);
    }
  };

  if (!user) return null;

  const policies = Object.values(SecurityPolicies);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mi Perfil"
        description="Información de la cuenta autenticada y permisos activos en tu sesión JWT."
        actions={
          <Button
            variant="outline"
            onClick={handleRefresh}
            isLoading={refreshing}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            Sincronizar /auth/me
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Datos de usuario"
            description="Información obtenida directamente desde GET /api/auth/me"
            action={<UserCheck className="h-5 w-5 text-emerald-600" />}
          />
          <dl className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
            <div className="flex justify-between py-3">
              <dt className="text-slate-500 dark:text-slate-400">ID de usuario</dt>
              <dd className="font-mono font-medium text-slate-900 dark:text-slate-100">#{user.id}</dd>
            </div>
            {user.tenantId != null && (
              <div className="flex justify-between py-3">
                <dt className="text-slate-500 dark:text-slate-400">Tenant (Empresa)</dt>
                <dd className="font-mono font-medium text-slate-900 dark:text-slate-100">
                  Tenant #{user.tenantId}
                </dd>
              </div>
            )}
            <div className="flex justify-between py-3">
              <dt className="text-slate-500 dark:text-slate-400">Nombre completo</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">{user.fullName}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-500 dark:text-slate-400">Usuario</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">{user.username}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-500 dark:text-slate-400">Correo electrónico</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">{user.email}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-500 dark:text-slate-400">Rol asignado</dt>
              <dd>
                <Badge tone="info">{user.role}</Badge>
              </dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-500 dark:text-slate-400">Último inicio de sesión</dt>
              <dd className="text-slate-700 dark:text-slate-300">{formatDateTime(user.lastLoginDate)}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-500 dark:text-slate-400">Expiración del token JWT</dt>
              <dd className="text-slate-700 dark:text-slate-300">
                {tokenExpiresAt ? formatDateTime(new Date(tokenExpiresAt)) : 'No disponible'}
              </dd>
            </div>
          </dl>
        </Card>

        <Card>
          <CardHeader
            title="Políticas de autorización"
            description="Permisos evaluados para tu rol (la verificación final siempre reside en el backend)"
            action={<Shield className="h-5 w-5 text-sky-600" />}
          />
          <div className="space-y-3">
            {policies.map((policy) => {
              const allowed = hasPermission(user.role, policy);
              return (
                <div
                  key={policy}
                  className="flex items-center justify-between rounded-xl border border-slate-200/80 px-4 py-3 dark:border-slate-800"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{policy}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Roles: {POLICY_ROLES[policy].join(', ')}
                    </p>
                  </div>
                  <Badge tone={allowed ? 'success' : 'neutral'}>
                    {allowed ? 'Permitido' : 'Sin acceso'}
                  </Badge>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
