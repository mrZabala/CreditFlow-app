import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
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
  PanelLeft,
  PanelTop,
  PhoneCall,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  Sparkles,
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
import { CommandPalette } from '@/components/layout/CommandPalette';
import { Badge } from '@/components/common/Badge';
import { CreditFlowLogo } from '@/components/common/CreditFlowLogo';

type PillarId = 'home' | 'operations' | 'supervision' | 'control' | 'settings';
type NavStyle = 'rail' | 'topbar';

interface NavItem {
  to: string;
  label: string;
  description: string;
  icon: typeof LayoutDashboard;
  permission?: SecurityPolicy | null;
  hideForRoles?: readonly AppRole[];
  pillar: PillarId;
}

const PILLARS: { id: PillarId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'home', label: 'Inicio', icon: LayoutDashboard },
  { id: 'operations', label: 'Operaciones', icon: PhoneCall },
  { id: 'supervision', label: 'Supervisión', icon: ShieldCheck },
  { id: 'control', label: 'Control y Auditoría', icon: ShieldAlert },
  { id: 'settings', label: 'Ajustes', icon: Settings },
];

const NAV_ITEMS: NavItem[] = [
  // INICIO
  {
    to: '/tenants',
    label: 'Empresas (Tenants)',
    description: 'Gestión SaaS multi-empresa',
    icon: Building2,
    permission: SecurityPolicies.SuperAdminOnly,
    pillar: 'home',
  },
  {
    to: '/dashboard',
    label: 'Dashboard Ejecutivo',
    description: 'KPIs globales y resumen diario',
    icon: LayoutDashboard,
    permission: null,
    hideForRoles: [AppRoles.SuperAdmin],
    pillar: 'home',
  },
  {
    to: '/my-day',
    label: 'Mi Día / Cola',
    description: 'Cola priorizada y Power Dialer',
    icon: CalendarClock,
    permission: SecurityPolicies.CanWorkAssignedPortfolio,
    hideForRoles: [AppRoles.SuperAdmin],
    pillar: 'home',
  },
  // OPERACIONES
  {
    to: '/clients',
    label: 'Clientes (Ficha 360°)',
    description: 'Directorio, teléfonos y gestiones',
    icon: Users,
    permission: SecurityPolicies.CanWorkAssignedPortfolio,
    pillar: 'operations',
  },
  {
    to: '/collections',
    label: 'Gestión de Cobranza',
    description: 'Promesas, acuerdos y seguimiento',
    icon: PhoneCall,
    permission: SecurityPolicies.CanManageCollections,
    pillar: 'operations',
  },
  {
    to: '/card-sales',
    label: 'Venta de Tarjetas',
    description: 'Pipeline comercial de tarjetas',
    icon: CreditCard,
    permission: SecurityPolicies.CanManageCardSales,
    pillar: 'operations',
  },
  // SUPERVISIÓN
  {
    to: '/supervisor-crm',
    label: 'Centro Supervisor',
    description: 'Carga/conteo 2 fases, gestión y DPD',
    icon: ShieldCheck,
    permission: SecurityPolicies.CanViewAllPortfolios,
    pillar: 'supervision',
  },
  {
    to: '/portfolios',
    label: 'Carteras y Lotes',
    description: 'Historial de lotes e importaciones',
    icon: FolderKanban,
    permission: SecurityPolicies.CanViewAllPortfolios,
    pillar: 'supervision',
  },
  {
    to: '/assignment',
    label: 'Asignación y Campañas',
    description: 'Distribución de casos por agente',
    icon: Shuffle,
    permission: SecurityPolicies.CanManagePortfolios,
    pillar: 'supervision',
  },
  {
    to: '/teams',
    label: 'Equipos y Metas',
    description: 'Objetivos y productividad',
    icon: UsersRound,
    permission: SecurityPolicies.CanViewTeamPerformance,
    pillar: 'supervision',
  },
  {
    to: '/attendance',
    label: 'Asistencia (WFM)',
    description: 'Turnos, pausas y control horario',
    icon: Clock,
    permission: SecurityPolicies.CanManageWfm,
    pillar: 'supervision',
  },
  // CONTROL Y AUDITORÍA
  {
    to: '/audit',
    label: 'Auditoría General',
    description: 'Trazabilidad inmutable y Diff',
    icon: ShieldAlert,
    permission: SecurityPolicies.CanViewAuditLogs,
    pillar: 'control',
  },
  {
    to: '/reports',
    label: 'Reportes y KPIs',
    description: 'Analítica y exportaciones',
    icon: BarChart3,
    permission: SecurityPolicies.CanViewReports,
    pillar: 'control',
  },
  {
    to: '/enterprise',
    label: 'Calidad y Comisiones',
    description: 'QA, conciliación bancaria y nómina',
    icon: Award,
    permission: SecurityPolicies.CanApproveOperations,
    pillar: 'control',
  },
  {
    to: '/legal',
    label: 'Legal y Reglas',
    description: 'Casos >120 DPD y escalamiento',
    icon: Gavel,
    permission: SecurityPolicies.CanApproveOperations,
    pillar: 'control',
  },
  // AJUSTES
  {
    to: '/users',
    label: 'Usuarios y Roles',
    description: 'Cuentas, roles y accesos',
    icon: UserCog,
    permission: SecurityPolicies.CanManageUsers,
    pillar: 'settings',
  },
  {
    to: '/settings',
    label: 'Configuración',
    description: 'Bancos, tipificaciones y SystemSettings',
    icon: Settings,
    permission: SecurityPolicies.AdminOnly,
    pillar: 'settings',
  },
];

function getRoleTheme(role?: string | null) {
  switch (role) {
    case AppRoles.Supervisor:
      return {
        modeLabel: 'Modo Supervisor',
        railBg: 'from-[#1E1B4B] via-[#312E81] to-[#1E1B4B]',
        pillClass: 'bg-indigo-500/15 text-indigo-700 ring-indigo-500/30 dark:text-indigo-300',
        activeBtn: 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/30',
        activeLink: 'bg-indigo-50 text-indigo-900 dark:bg-indigo-500/15 dark:text-indigo-300',
      };
    case AppRoles.Collector:
      return {
        modeLabel: 'Modo Agente',
        railBg: 'from-[#064E3B] via-[#065F46] to-[#022C22]',
        pillClass: 'bg-emerald-500/15 text-emerald-700 ring-emerald-500/30 dark:text-emerald-300',
        activeBtn: 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30',
        activeLink: 'bg-emerald-50 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-300',
      };
    case AppRoles.Auditor:
      return {
        modeLabel: 'Modo Auditor (Solo Lectura)',
        railBg: 'from-[#451A03] via-[#78350F] to-[#451A03]',
        pillClass: 'bg-amber-500/15 text-amber-800 ring-amber-500/30 dark:text-amber-300',
        activeBtn: 'bg-amber-500 text-white shadow-lg shadow-amber-500/30',
        activeLink: 'bg-amber-50 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300',
      };
    default:
      return {
        modeLabel: role === AppRoles.SuperAdmin ? 'Backoffice SaaS' : 'Modo Administrador',
        railBg: 'from-[#092B59] via-[#0F3C7A] to-[#071F40]',
        pillClass: 'bg-[#2583EB]/15 text-[#092B59] ring-[#2583EB]/30 dark:text-[#60A5FA]',
        activeBtn: 'bg-[#2583EB] text-white shadow-lg shadow-[#2583EB]/30',
        activeLink: 'bg-[#EAF3FC] text-[#092B59] dark:bg-[#2583EB]/15 dark:text-[#60A5FA]',
      };
  }
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [navStyle, setNavStyle] = useState<NavStyle>(
    () => (localStorage.getItem('cf_nav_style') as NavStyle) || 'rail',
  );
  const [subPanelOpen, setSubPanelOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [openMegaPillar, setOpenMegaPillar] = useState<PillarId | null>(null);
  const [liveStatus, setLiveStatus] = useState<AgentLiveStatus>(AgentLiveStatus.Available);

  const profileMenuRef = useRef<HTMLDivElement>(null);
  const notifMenuRef = useRef<HTMLDivElement>(null);
  const megaMenuRef = useRef<HTMLDivElement>(null);
  const updateLiveStatus = useUpdateLiveStatus();

  const roleTheme = getRoleTheme(user?.role);
  const canWorkPortfolio = hasPermission(user, SecurityPolicies.CanWorkAssignedPortfolio);
  const canManageCollections = hasPermission(user, SecurityPolicies.CanManageCollections);
  const overduePromisesQuery = useOverduePromises(canManageCollections);
  const mySummaryQuery = useMyPortfolioSummary(canWorkPortfolio);

  const overduePromisesCount = overduePromisesQuery.data?.length ?? 0;
  const portfolioAlertsCount =
    (mySummaryQuery.data?.overduePromisesCount ?? 0) +
    (mySummaryQuery.data?.promisesTodayCount ?? 0);
  const totalAlerts = overduePromisesCount + portfolioAlertsCount;

  const visibleNavItems = useMemo(
    () =>
      NAV_ITEMS.filter((item) => {
        if (
          item.hideForRoles &&
          user?.role &&
          item.hideForRoles.some((r) => r.toLowerCase() === user.role.toLowerCase())
        ) {
          return false;
        }
        return !item.permission || hasPermission(user, item.permission);
      }),
    [user],
  );

  const visiblePillars = useMemo(
    () => PILLARS.filter((p) => visibleNavItems.some((item) => item.pillar === p.id)),
    [visibleNavItems],
  );

  const routePillar = useMemo<PillarId>(() => {
    const match = visibleNavItems.find((i) => location.pathname.startsWith(i.to));
    return match?.pillar ?? visiblePillars[0]?.id ?? 'home';
  }, [location.pathname, visibleNavItems, visiblePillars]);

  const [activePillar, setActivePillar] = useState<PillarId>(routePillar);
  useEffect(() => {
    setActivePillar(routePillar);
  }, [routePillar]);

  // Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
      if (megaMenuRef.current && !megaMenuRef.current.contains(event.target as Node)) {
        setOpenMegaPillar(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleNavStyle = () => {
    const next: NavStyle = navStyle === 'rail' ? 'topbar' : 'rail';
    setNavStyle(next);
    localStorage.setItem('cf_nav_style', next);
    setOpenMegaPillar(null);
    toast.success(
      next === 'rail' ? 'Vista cambiada a Icon Rail + Panel Contextual' : 'Vista cambiada a Top Mega-Navbar',
    );
  };

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    await logout();
    toast.success('Sesión cerrada correctamente.');
    navigate('/login', { replace: true });
  };

  const activePillarItems = visibleNavItems.filter((i) => i.pillar === activePillar);
  const activePillarMeta = PILLARS.find((p) => p.id === activePillar);

  return (
    <div className="flex min-h-screen bg-[#F5F7FA] text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* DESKTOP ICON RAIL + CONTEXTUAL SUB-PANEL (Option 1 + Option 4) */}
      {navStyle === 'rail' && (
        <div className="hidden lg:flex shrink-0 sticky top-0 h-screen z-40">
          {/* Ultra-slim 68px Role-Themed Icon Rail */}
          <aside
            aria-label="Pilares principales"
            className={clsx(
              'flex w-[68px] flex-col items-center justify-between bg-gradient-to-b py-3.5 text-white shadow-xl',
              roleTheme.railBg,
            )}
          >
            <div className="flex flex-col items-center gap-3 w-full">
              <Link
                to={getDefaultRouteForRole(user)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 transition"
                title={env.appName}
              >
                <CreditFlowLogo variant="mark" onDark />
              </Link>

              <div className="h-px w-8 bg-white/15 my-1" />

              {visiblePillars.map((pillar) => {
                const Icon = pillar.icon;
                const isActive = activePillar === pillar.id;
                return (
                  <button
                    key={pillar.id}
                    type="button"
                    title={pillar.label}
                    onClick={() => {
                      if (activePillar === pillar.id) {
                        setSubPanelOpen((v) => !v);
                      } else {
                        setActivePillar(pillar.id);
                        setSubPanelOpen(true);
                      }
                    }}
                    className={clsx(
                      'relative flex h-11 w-11 items-center justify-center rounded-xl transition-all duration-150 cursor-pointer',
                      isActive ? roleTheme.activeBtn : 'text-white/70 hover:bg-white/10 hover:text-white',
                    )}
                  >
                    <Icon className="h-5 w-5" />
                    {pillar.id === 'operations' && totalAlerts > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                        {totalAlerts > 9 ? '9+' : totalAlerts}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                title="Búsqueda rápida (Ctrl+K)"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white/80 hover:bg-white/20 hover:text-white cursor-pointer"
              >
                <Search className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={toggleNavStyle}
                title="Cambiar a Barra Superior (Mega-Navbar)"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <PanelTop className="h-4 w-4" />
              </button>
            </div>
          </aside>

          {/* Contextual Sub-Panel */}
          {subPanelOpen && (
            <aside className="flex w-60 flex-col border-r border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4 dark:border-slate-800">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white truncate">
                    {activePillarMeta?.label}
                  </p>
                  <span
                    className={clsx(
                      'mt-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ring-inset',
                      roleTheme.pillClass,
                    )}
                  >
                    <Sparkles className="h-2.5 w-2.5" /> {roleTheme.modeLabel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSubPanelOpen(false)}
                  title="Ocultar sub-panel"
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav className="flex-1 overflow-y-auto p-3 space-y-1.5">
                {activePillarItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        clsx(
                          'group flex items-start gap-3 rounded-xl px-3 py-2.5 transition-all',
                          isActive
                            ? clsx(roleTheme.activeLink, 'font-semibold shadow-xs')
                            : 'text-slate-600 hover:bg-slate-100/80 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-100',
                        )
                      }
                    >
                      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] leading-tight">{item.label}</p>
                        <p className="mt-0.5 truncate text-[11px] opacity-70">{item.description}</p>
                      </div>
                    </NavLink>
                  );
                })}
              </nav>

              <div className="border-t border-slate-100 p-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500 hover:border-[#2583EB] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Search className="h-3.5 w-3.5" /> Ir rápido...
                  </span>
                  <kbd className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold shadow-xs dark:bg-slate-800">
                    Ctrl K
                  </kbd>
                </button>
              </div>
            </aside>
          )}
        </div>
      )}

      {/* MOBILE DRAWER */}
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-white shadow-2xl transition-transform duration-200 dark:bg-slate-900 lg:hidden',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4 dark:border-slate-800">
          <CreditFlowLogo variant="compact" />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-3 space-y-4">
          {visiblePillars.map((pillar) => (
            <div key={pillar.id} className="space-y-1">
              <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {pillar.label}
              </p>
              {visibleNavItems
                .filter((i) => i.pillar === pillar.id)
                .map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        clsx(
                          'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium',
                          isActive ? roleTheme.activeLink : 'text-slate-600 dark:text-slate-300',
                        )
                      }
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
            </div>
          ))}
        </nav>
      </aside>

      {/* MAIN CONTENT SHELL */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* TOPBAR (includes Mega-Navbar when navStyle === 'topbar') */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/75 bg-white/90 px-4 backdrop-blur-md sm:px-6 dark:border-slate-800/90 dark:bg-slate-900/90">
          <div className="flex items-center gap-3 min-w-0" ref={megaMenuRef}>
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menú"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>

            {navStyle === 'topbar' ? (
              <div className="hidden lg:flex items-center gap-2">
                <Link to={getDefaultRouteForRole(user)} className="mr-2 shrink-0">
                  <CreditFlowLogo variant="compact" />
                </Link>
                {visiblePillars.map((pillar) => {
                  const Icon = pillar.icon;
                  const pItems = visibleNavItems.filter((i) => i.pillar === pillar.id);
                  const isOpen = openMegaPillar === pillar.id;
                  const isCurrent = routePillar === pillar.id;
                  return (
                    <div key={pillar.id} className="relative">
                      <button
                        type="button"
                        onClick={() => setOpenMegaPillar(isOpen ? null : pillar.id)}
                        className={clsx(
                          'inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer',
                          isCurrent || isOpen
                            ? roleTheme.activeLink
                            : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{pillar.label}</span>
                        <ChevronDown className="h-3 w-3 opacity-60" />
                      </button>

                      {isOpen && (
                        <div className="absolute left-0 top-12 z-50 w-72 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
                          {pItems.map((item) => {
                            const ItemIcon = item.icon;
                            return (
                              <NavLink
                                key={item.to}
                                to={item.to}
                                onClick={() => setOpenMegaPillar(null)}
                                className={({ isActive }) =>
                                  clsx(
                                    'flex items-start gap-3 rounded-xl px-3 py-2.5 transition',
                                    isActive
                                      ? roleTheme.activeLink
                                      : 'hover:bg-slate-100 dark:hover:bg-slate-800',
                                  )
                                }
                              >
                                <ItemIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#2583EB]" />
                                <div>
                                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                                    {item.label}
                                  </p>
                                  <p className="text-[11px] text-slate-400">{item.description}</p>
                                </div>
                              </NavLink>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-3 truncate">
                <Breadcrumbs />
              </div>
            )}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Quick Ctrl+K Search Pill */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden md:inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-500 hover:border-[#2583EB] dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Buscar...</span>
              <kbd className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-400 dark:bg-slate-900">
                Ctrl K
              </kbd>
            </button>

            {/* Nav Style Switcher (Rail vs Mega-Navbar) */}
            <button
              type="button"
              onClick={toggleNavStyle}
              title={navStyle === 'rail' ? 'Cambiar a Mega-Navbar superior' : 'Cambiar a Icon Rail lateral'}
              className="hidden lg:inline-flex rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
            >
              {navStyle === 'rail' ? <PanelTop className="h-4 w-4" /> : <PanelLeft className="h-4 w-4" />}
            </button>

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
                className="hidden xl:block rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-400 cursor-pointer"
              >
                <option value={AgentLiveStatus.Available}>{AGENT_LIVE_STATUS_LABELS[AgentLiveStatus.Available]}</option>
                <option value={AgentLiveStatus.InManagement}>{AGENT_LIVE_STATUS_LABELS[AgentLiveStatus.InManagement]}</option>
                <option value={AgentLiveStatus.OnBreak}>{AGENT_LIVE_STATUS_LABELS[AgentLiveStatus.OnBreak]}</option>
                <option value={AgentLiveStatus.Offline}>{AGENT_LIVE_STATUS_LABELS[AgentLiveStatus.Offline]}</option>
              </select>
            )}

            {/* Notifications Popover */}
            <div className="relative" ref={notifMenuRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((open) => !open)}
                aria-label="Notificaciones y alertas"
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
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">Alertas operativas</p>
                    <Badge tone={totalAlerts > 0 ? 'danger' : 'neutral'}>{totalAlerts} pendientes</Badge>
                  </div>
                  <div className="mt-2 space-y-2 text-xs">
                    {canWorkPortfolio && portfolioAlertsCount > 0 && (
                      <Link
                        to="/my-day"
                        onClick={() => setNotifOpen(false)}
                        className="block rounded-xl bg-amber-50 p-2.5 text-amber-900 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-200"
                      >
                        <p className="font-semibold">{portfolioAlertsCount} promesa(s) por atender en Mi Día</p>
                      </Link>
                    )}
                    {canManageCollections && overduePromisesCount > 0 && (
                      <Link
                        to="/collections"
                        onClick={() => setNotifOpen(false)}
                        className="block rounded-xl bg-rose-50 p-2.5 text-rose-900 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-200"
                      >
                        <p className="font-semibold">{overduePromisesCount} promesa(s) vencidas</p>
                      </Link>
                    )}
                    {totalAlerts === 0 && (
                      <p className="py-4 text-center text-slate-500">Sin alertas urgentes.</p>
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
              aria-label="Cambiar tema"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>

            {/* Profile Dropdown */}
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((open) => !open)}
                className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-[#F8FAFC] py-1.5 pl-2 pr-2.5 text-left transition hover:border-[#2583EB]/40 dark:border-slate-800 dark:bg-slate-800/50 cursor-pointer"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#092B59] text-xs font-bold text-white dark:bg-[#2583EB]">
                  {user?.fullName?.slice(0, 2).toUpperCase() ?? 'CF'}
                </div>
                <div className="hidden text-left sm:block">
                  <p className="max-w-[120px] truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {user?.fullName}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">{formatRoleLabel(user?.role)}</p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                  <div className="border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{user?.fullName}</p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">{user?.email}</p>
                    <div className="mt-2">
                      <Badge tone="info">{formatRoleLabel(user?.role)}</Badge>
                    </div>
                  </div>
                  <div className="py-1">
                    <Link
                      to="/profile"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <UserIcon className="h-4 w-4 text-slate-400" /> Mi Perfil
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" /> Cerrar sesión
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <CollectorAttendanceBar />

        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>

      {/* Global Command Palette (Ctrl+K) */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        canSearchClients={canWorkPortfolio}
        navItems={visibleNavItems.map((i) => ({
          to: i.to,
          label: i.label,
          pillar: PILLARS.find((p) => p.id === i.pillar)?.label ?? '',
          description: i.description,
        }))}
      />
    </div>
  );
}
