import { useState } from 'react';
import { KeyRound, RefreshCw, Shield, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient as api } from '@/lib/axios';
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
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPwd, setChangingPwd] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Las contraseñas nuevas no coinciden.');
      return;
    }
    setChangingPwd(true);
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      toast.success('Contraseña actualizada correctamente.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || 'No se pudo cambiar la contraseña.');
    } finally {
      setChangingPwd(false);
    }
  };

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

      <Card>
        <CardHeader
          title="Cambiar contraseña"
          description="Actualiza tu contraseña de acceso (revoca sesiones anteriores de refresh token)"
          action={<KeyRound className="h-5 w-5 text-amber-500" />}
        />
        <form onSubmit={handleChangePassword} className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Contraseña actual
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Nueva contraseña (mín. 8)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Confirmar nueva contraseña
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div className="sm:col-span-3 flex justify-end">
            <Button type="submit" isLoading={changingPwd}>
              Actualizar contraseña
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
