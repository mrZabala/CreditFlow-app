import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

const ROUTE_LABELS: Record<string, string> = {
  dashboard: 'Resumen',
  'my-day': 'Mi Día',
  'my-portfolio': 'Mi Cartera',
  'supervisor-crm': 'Centro del Supervisor',
  portfolios: 'Carteras',
  import: 'Subir Cartera',
  assignment: 'Asignación',
  'card-sales': 'Venta de Tarjetas',
  enterprise: 'Calidad y Comisiones',
  legal: 'Cobro Legal y Reglas',
  audit: 'Historial de Actividad',
  attendance: 'Asistencia y Horarios',
  users: 'Usuarios',
  teams: 'Equipos y Metas',
  tenants: 'Empresas',
  clients: 'Clientes',
  'loan-products': 'Productos de Crédito',
  loans: 'Préstamos',
  installments: 'Cuotas',
  payments: 'Pagos',
  collections: 'Cobranzas',
  reports: 'Reportes',
  notifications: 'Notificaciones',
  settings: 'Configuración',
  profile: 'Mi Perfil',
  new: 'Nuevo',
};

export function Breadcrumbs() {
  const location = useLocation();
  const segments = location.pathname.split('/').filter(Boolean);

  if (segments.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200"
      >
        <Home className="h-3.5 w-3.5" />
        <span className="sr-only">Inicio</span>
      </Link>
      {segments.map((segment, index) => {
        const to = `/${segments.slice(0, index + 1).join('/')}`;
        const isLast = index === segments.length - 1;
        const label = ROUTE_LABELS[segment] ?? (/^\d+$/.test(segment) ? `#${segment}` : segment);

        return (
          <span key={to} className="inline-flex items-center gap-1.5">
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            {isLast ? (
              <span className="font-medium text-slate-800 dark:text-slate-200">{label}</span>
            ) : (
              <Link to={to} className="hover:text-slate-900 dark:hover:text-slate-200">
                {label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
