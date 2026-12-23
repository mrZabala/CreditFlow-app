import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { hasPermission, type SecurityPolicy } from '@/config/permissions';
import { useAuth } from '@/features/auth/AuthContext';

export function RequirePermission({
  permission,
  fallback = null,
  children,
}: {
  permission: SecurityPolicy;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const { user } = useAuth();
  if (!hasPermission(user?.role, permission)) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}

export function ProtectedRoute({
  requiredPermission,
  children,
}: {
  requiredPermission?: SecurityPolicy;
  children: ReactNode;
}) {
  const { isAuthenticated, isInitializing, user } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3 text-slate-600 dark:text-slate-300">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
          <p className="text-sm font-medium">Verificando sesión...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const redirect = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?redirect=${encodeURIComponent(redirect)}`} replace />;
  }

  if (requiredPermission && !hasPermission(user?.role, requiredPermission)) {
    return <Navigate to="/403" replace />;
  }

  return <>{children}</>;
}
