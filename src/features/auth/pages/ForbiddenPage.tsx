import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { getDefaultRouteForRole } from '@/config/permissions';
import { Button } from '@/components/common/Button';
import { useAuth } from '@/features/auth/AuthContext';

export function ForbiddenPage() {
  const { user } = useAuth();
  const homeRoute = getDefaultRouteForRole(user);

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400">
        <ShieldAlert className="h-8 w-8" />
      </div>
      <p className="mt-5 text-sm font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
        Error 403 · Acceso restringido
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
        No tienes permisos para ver esta sección
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
        Tu rol actual ({user?.role ?? 'Sin rol'}) no está autorizado para acceder a este módulo. Si
        necesitas acceso, solicita un cambio de rol a un administrador.
      </p>
      <div className="mt-6">
        <Link to={homeRoute}>
          <Button leftIcon={<ArrowLeft className="h-4 w-4" />}>Volver a mi pantalla principal</Button>
        </Link>
      </div>
    </div>
  );
}
