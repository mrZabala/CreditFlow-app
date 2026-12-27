import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import {
  Award,
  BarChart3,
  Bell,
  Building2,
  CalendarClock,
  ChevronDown,
  Clock,
  CreditCard,
  FolderKanban,
  Gavel,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PhoneCall,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  Sun,
  UserCog,
  User as UserIcon,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { env } from '@/config/env';
import {
  AppRoles,
  formatRoleLabel,
  getDefaultRouteForRole,
  hasPermission,
  SecurityPolicies,
  type AppRole,
  type SecurityPolicy,
} from '@/config/permissions';
import { useTheme } from '@/hooks/useTheme';
import { useAuth } from '@/features/auth/AuthContext';
import { useOverduePromises } from '@/features/collections/hooks';
import { useMyPortfolioSummary } from '@/features/portfolios/hooks';
import { useUpdateLiveStatus } from '@/features/bpo/hooks';
import { AGENT_LIVE_STATUS_LABELS, AgentLiveStatus } from '@/types/enums';
import { CollectorAttendanceBar } from '@/features/attendance/components/CollectorAttendanceBar';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Badge } from '@/components/common/Badge';
import { CreditFlowLogo } from '@/components/common/CreditFlowLogo';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  permission?: SecurityPolicy | null;
  hideForRoles?: readonly AppRole[];
  section: 'core' | 'operations' | 'admin';
}

const NAV_ITEMS: NavItem[] = [
  // BACKOFFICE SAAS (Solo SuperAdmin)
  {
    to: '/tenants',
    label: 'Empresas (Tenants)',
    icon: Building2,
    permission: SecurityPolicies.SuperAdminOnly,
    section: 'admin',
  },
  // GENERAL (Operación CreditFlow — oculto en Backoffice SuperAdmin)
  {
    to: '/dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    permission: null,
    hideForRoles: [AppRoles.SuperAdmin],
    section: 'core',
  },
  {
    to: '/my-day',
    label: 'Mi Día / Cola',
    icon: CalendarClock,
    permission: SecurityPolicies.CanWorkAssignedPortfolio,
    hideForRoles: [AppRoles.SuperAdmin],
    section: 'core',
  },
  // OPERACIONES
  {
    to: '/supervisor-crm',
    label: 'Centro Supervisor',
    icon: ShieldCheck,
    permission: SecurityPolicies.CanViewAllPortfolios,
    section: 'operations',
  },
  {
    to: '/portfolios',
    label: 'Carteras y Data',
    icon: FolderKanban,
    permission: SecurityPolicies.CanViewAllPortfolios,
    section: 'operations',
  },
  {
    to: '/clients',
    label: 'Clientes (Vista 360°)',
    icon: Users,
    permission: SecurityPolicies.CanWorkAssignedPortfolio,
    section: 'operations',
  },
  {
    to: '/collections',
    label: 'Gestión de Cobranza',
    icon: PhoneCall,
    permission: SecurityPolicies.CanManageCollections,
    section: 'operations',
  },
  {
    to: '/card-sales',
    label: 'Venta de Tarjetas',
    icon: CreditCard,
    permission: SecurityPolicies.CanManageCardSales,
    section: 'operations',
  },
  // GESTIÓN Y CONTROL
  {
    to: '/assignment',
    label: 'Asignación y Campañas',
    icon: Shuffle,
    permission: SecurityPolicies.CanManagePortfolios,
    section: 'admin',
  },
  {
    to: '/reports',
    label: 'Reportes y KPIs',
    icon: BarChart3,
    permission: SecurityPolicies.CanViewReports,
    section: 'admin',
  },
  {
    to: '/enterprise',
    label: 'Calidad y Comisiones',
    icon: Award,
    permission: SecurityPolicies.CanApproveOperations,
    section: 'admin',
  },
  {
    to: '/legal',
    label: 'Legal y Reglas',
    icon: Gavel,
    permission: SecurityPolicies.CanApproveOperations,
    section: 'admin',
  },
  {
    to: '/audit',
    label: 'Auditoría General',
    icon: ShieldAlert,
    permission: SecurityPolicies.CanViewAuditLogs,
    section: 'admin',
  },
  {
    to: '/teams',
    label: 'Equipos y Metas',
    icon: UsersRound,
    permission: SecurityPolicies.CanViewTeamPerformance,
    section: 'admin',
  },
  {
    to: '/attendance',
    label: 'Asistencia (WFM)',
    icon: Clock,
    permission: SecurityPolicies.CanManageWfm,
    section: 'admin',
  },
  {
    to: '/users',
    label: 'Usuarios y Roles',
    icon: UserCog,
    permission: SecurityPolicies.CanManageUsers,
    section: 'admin',
  },
  {
    to: '/settings',
    label: 'Configuración',
    icon: Settings,
    permission: SecurityPolicies.AdminOnly,
    section: 'admin',
  },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [liveStatus, setLiveStatus] = useState<AgentLiveStatus>(AgentLiveStatus.Available);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const notifMenuRef = useRef<HTMLDivElement>(null);
  const updateLiveStatus = useUpdateLiveStatus();

  const canWorkPortfolio = hasPermission(user, SecurityPolicies.CanWorkAssignedPortfolio);
  const canManageCollections = hasPermission(user, SecurityPolicies.CanManageCollections);
  const overduePromisesQuery = useOverduePromises(canManageCollections);
  const mySummaryQuery = useMyPortfolioSummary(canWorkPortfolio);

  const overduePromisesCount = overduePromisesQuery.data?.length ?? 0;
  const portfolioAlertsCount =
    (mySummaryQuery.data?.overduePromisesCount ?? 0) +
    (mySummaryQuery.data?.promisesTodayCount ?? 0);
  const totalAlerts = overduePromisesCount + portfolioAlertsCount;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (
      item.hideForRoles &&
      user?.role &&
      item.hideForRoles.some((r) => r.toLowerCase() === user.role.toLowerCase())
    ) {
      return false;
    }
    return !item.permission || hasPermission(user, item.permission);
  });

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    await logout();
    toast.success('Sesión cerrada correctamente.');
    navigate('/login', { replace: true });
  };

  const renderNavSection = (title: string, section: NavItem['section']) => {
    const items = visibleNavItems.filter((item) => item.section === section);
    if (items.length === 0) return null;

    return (
      <div className="space-y-1">
        {!collapsed && (
          <p className="px-3 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {title}
          </p>
        )}
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              title={collapsed ? item.label : undefined}
              className={({ isActive }) =>
                clsx(
                  'group flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm font-medium transition-all duration-150',
                  isActive
                    ? 'bg-[#EAF3FC] text-[#092B59] font-semibold dark:bg-[#2583EB]/15 dark:text-[#60A5FA]'
                    : 'text-slate-600 hover:bg-slate-100/80 hover:text-[#092B59] dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-100',
                  collapsed && 'justify-center px-2',
                )
              }
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-[#F5F7FA] text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
      {/* Mobile sidebar backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#092B59]/45 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Navegación principal"
        className={clsx(
          'fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-200/75 bg-white transition-all duration-200 dark:border-slate-800/90 dark:bg-slate-900 lg:static lg:translate-x-0',
          collapsed ? 'w-20' : 'w-64',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4 dark:border-slate-800">
          <Link
            to={getDefaultRouteForRole(user)}
            className="flex items-center overflow-hidden"
            aria-label={env.appName}
          >
            <CreditFlowLogo variant={collapsed ? 'mark' : 'compact'} />
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Cerrar menú"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-2">
          {renderNavSection('General', 'core')}
          {renderNavSection('Operaciones', 'operations')}
          {renderNavSection(
            user?.role === AppRoles.SuperAdmin ? 'Backoffice SaaS' : 'Gestión y Control',
            'admin',
          )}
        </nav>

        <div className="hidden border-t border-slate-200 p-3 lg:block dark:border-slate-800">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4" />
                <span>Colapsar menú</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/70 bg-white/95 px-4 backdrop-blur-md sm:px-6 dark:border-slate-800/90 dark:bg-slate-900/95">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menú de navegación"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block truncate">
              <Breadcrumbs />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {canWorkPortfolio && (
              <select
                aria-label="Estado operativo en tiempo real"
                value={liveStatus}
                onChange={(e) => {
                  const next = Number(e.target.value) as AgentLiveStatus;
                  setLiveStatus(next);
                  updateLiveStatus.mutate(next, {
                    onSuccess: () => toast.success(`Estado cambiado a ${AGENT_LIVE_STATUS_LABELS[next]}`),
                    onError: () => toast.error('No se pudo actualizar tu estado en vivo.'),
                  });
                }}
                className="hidden sm:block rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-400 cursor-pointer"
              >
                <option value={AgentLiveStatus.Available}>{AGENT_LIVE_STATUS_LABELS[AgentLiveStatus.Available]}</option>
                <option value={AgentLiveStatus.InManagement}>{AGENT_LIVE_STATUS_LABELS[AgentLiveStatus.InManagement]}</option>
                <option value={AgentLiveStatus.OnBreak}>{AGENT_LIVE_STATUS_LABELS[AgentLiveStatus.OnBreak]}</option>
                <option value={AgentLiveStatus.Offline}>{AGENT_LIVE_STATUS_LABELS[AgentLiveStatus.Offline]}</option>
              </select>
            )}
            {/* Compact Actionable Notification Drawer / Popover */}
            <div className="relative" ref={notifMenuRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((open) => !open)}
                aria-label="Notificaciones y alertas"
                aria-expanded={notifOpen}
                className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
              >
                <Bell className="h-5 w-5" />
                {totalAlerts > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#CE1126] px-1 text-[10px] font-bold text-white">
                    {totalAlerts > 99 ? '99+' : totalAlerts}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Alertas operativas
                    </p>
                    <Badge tone={totalAlerts > 0 ? 'danger' : 'neutral'}>
                      {totalAlerts} pendientes
                    </Badge>
                  </div>
                  <div className="mt-2 space-y-2 text-xs">
                    {canWorkPortfolio && portfolioAlertsCount > 0 && (
                      <Link
                        to="/my-portfolio"
                        onClick={() => setNotifOpen(false)}
                        className="block rounded-xl bg-amber-50 p-2.5 text-amber-900 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-200"
                      >
                        <p className="font-semibold">
                          {portfolioAlertsCount} promesa(s) por atender en Mi Cartera
                        </p>
                        <p className="mt-0.5 text-[11px] opacity-80">
                          Ir directamente a tu cola priorizada de gestión.
                        </p>
                      </Link>
                    )}
                    {canManageCollections && overduePromisesCount > 0 && (
                      <Link
                        to={user?.role === AppRoles.Collector ? '/my-portfolio' : '/collections'}
                        onClick={() => setNotifOpen(false)}
                        className="block rounded-xl bg-rose-50 p-2.5 text-rose-900 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-200"
                      >
                        <p className="font-semibold">
                          {overduePromisesCount} promesa(s) de préstamos vencidas
                        </p>
                        <p className="mt-0.5 text-[11px] opacity-80">
                          Requieren seguimiento inmediato hoy.
                        </p>
                      </Link>
                    )}
                    {totalAlerts === 0 && (
                      <p className="py-4 text-center text-slate-500">
                        Sin alertas urgentes por el momento.
                      </p>
                    )}
                  </div>
                  <div className="mt-3 border-t border-slate-100 pt-2 text-right dark:border-slate-800">
                    <Link
                      to="/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs font-semibold text-[#2583EB] hover:underline"
                    >
                      Ver historial completo →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>

            {/* Profile Dropdown */}
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((open) => !open)}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2.5 rounded-[10px] border border-slate-200/80 bg-[#F8FAFC] py-1.5 pl-2 pr-3 text-left transition-all duration-150 hover:border-[#2583EB]/30 hover:bg-[#EAF3FC]/50 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#092B59] text-xs font-bold text-white dark:bg-[#2583EB]">
                  {user?.fullName?.slice(0, 2).toUpperCase() ?? 'CF'}
                </div>
                <div className="hidden text-left sm:block">
                  <p className="max-w-[140px] truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {user?.fullName}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {formatRoleLabel(user?.role)}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {user?.fullName}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {user?.email}
                    </p>
                    <div className="mt-2">
                      <Badge tone="info">{user?.role}</Badge>
                    </div>
                  </div>
                  <div className="py-1">
                    <Link
                      to="/profile"
                      role="menuitem"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <UserIcon className="h-4 w-4 text-slate-400" />
                      Mi Perfil
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" />
                      Cerrar sesión
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <CollectorAttendanceBar />

        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-4 sm:hidden">
            <Breadcrumbs />
          </div>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
