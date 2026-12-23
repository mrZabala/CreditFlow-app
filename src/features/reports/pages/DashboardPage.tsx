import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  DollarSign,
  FileSpreadsheet,
  FolderKanban,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  Target,
  TrendingUp,
  Trophy,
  Users,
  UsersRound,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppRoles } from '@/config/permissions';
import {
  LOAN_STATUS_LABELS,
  LoanStatus,
  PAYMENT_METHOD_LABELS,
  RISK_LEVEL_LABELS,
  RiskLevel,
} from '@/types/enums';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  formatPercent,
} from '@/utils/formatters';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import { CardSkeleton, EmptyState, ErrorState, PageHeader } from '@/components/common/States';
import { useAuth } from '@/features/auth/AuthContext';
import { useClientsList } from '@/features/clients/hooks';
import { useLoansList } from '@/features/loans/hooks';
import { usePaymentsPaged } from '@/features/payments/hooks';
import { useOverduePromises } from '@/features/collections/hooks';
import {
  useAgingReport,
  useCollectorPerformance,
  usePortfolioSummary,
} from '@/features/reports/hooks';
import { AdminGovernanceWidgets } from '@/features/portfolios/components/AdminGovernanceWidgets';
import { useMyPortfolioSummary } from '@/features/portfolios/hooks';
import { useTeamPerformanceDashboard } from '@/features/teams/hooks';
import {
  CollectorGoalModal,
  type CollectorGoalTarget,
} from '@/features/teams/components/CollectorGoalModal';

const RISK_COLORS = ['#2583EB', '#F2A900', '#CE1126', '#94A3B8'];
const STATUS_COLORS = ['#94A3B8', '#124A91', '#2583EB', '#CE1126', '#092B59', '#F2A900'];

// ============================================================================
// 1. COLLECTOR (GESTOR) PERSONAL GOAL DASHBOARD
// ============================================================================
function CollectorGoalDashboard() {
  const { user } = useAuth();
  const mySummaryQuery = useMyPortfolioSummary();
  const overduePromisesQuery = useOverduePromises();
  const myPerfQuery = useCollectorPerformance(true);

  const handleRefresh = () => {
    void mySummaryQuery.refetch();
    void overduePromisesQuery.refetch();
    void myPerfQuery.refetch();
  };

  const summary = mySummaryQuery.data;
  const myPerf = myPerfQuery.data?.[0];

  const currency = summary?.currency ?? 'DOP';
  const goalAmount = summary?.collectionGoalAmount ?? 0;
  const collectedAmount = summary?.recoveredAmount ?? 0;
  const remainingToGoal = Math.max(0, goalAmount - collectedAmount);
  const goalPct =
    summary?.goalCompletionPercentage ??
    (goalAmount > 0 ? Math.min(100, (collectedAmount / goalAmount) * 100) : 0);

  const totalAssigned = summary?.totalAssigned ?? 0;
  const attendedClients = summary?.attendedClientsCount ?? summary?.contactedCount ?? 0;
  const pendingClients = Math.max(0, totalAssigned - attendedClients);
  const coveragePct = totalAssigned > 0 ? Math.round((attendedClients / totalAssigned) * 100) : 0;

  const daysRemaining = summary?.daysRemaining;
  const isUrgent = typeof daysRemaining === 'number' && daysRemaining <= 5;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Mi Meta de Cobros · ${user?.fullName ?? ''}`}
        description={
          summary?.teamName
            ? `Equipo: ${summary.teamName} · Seguimiento diario de tu meta asignada y cobertura de cartera.`
            : 'Seguimiento diario de tu meta de recolección, vencimiento y clientes atendidos.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/my-portfolio">
              <Button leftIcon={<Briefcase className="h-4 w-4" />}>Trabajar Mi Cartera</Button>
            </Link>
            <Button
              variant="outline"
              onClick={handleRefresh}
              isLoading={mySummaryQuery.isFetching || overduePromisesQuery.isFetching}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              Actualizar
            </Button>
          </div>
        }
      />

      {mySummaryQuery.isLoading ? (
        <CardSkeleton count={4} />
      ) : mySummaryQuery.isError ? (
        <ErrorState
          error={mySummaryQuery.error}
          title="No se pudo cargar tu meta de recolección"
          onRetry={() => void mySummaryQuery.refetch()}
        />
      ) : (
        <>
          {/* Hero Goal Banner — Fintech Corporate Navy */}
          <div className="rounded-xl bg-gradient-to-r from-[#092B59] to-[#124A91] p-6 text-white cf-card-shadow">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-[#F2A900]">
                    <Target className="h-3.5 w-3.5" />
                    Meta Asignada por Administración
                  </span>
                  {summary?.goalDueDate && (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                        isUrgent ? 'bg-[#CE1126] text-white' : 'bg-[#0098A6]/30 text-sky-100'
                      }`}
                    >
                      <CalendarClock className="h-3.5 w-3.5" />
                      Vence: {formatDate(summary.goalDueDate)}
                      {typeof daysRemaining === 'number'
                        ? ` (${daysRemaining > 0 ? `${daysRemaining} días restantes` : 'Vencida'})`
                        : ''}
                    </span>
                  )}
                </div>
                <p className="pt-2 text-xs text-slate-300">Recolectado vs Meta del Período</p>
                <div className="flex flex-wrap items-baseline gap-3 tabular-nums">
                  <span className="text-3xl font-extrabold text-white">
                    {formatCurrency(collectedAmount, currency)}
                  </span>
                  <span className="text-sm text-slate-300">
                    de <strong className="text-white">{formatCurrency(goalAmount, currency)}</strong>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-6 tabular-nums">
                <div className="text-right">
                  <p className="text-xs text-slate-300">Faltante para la meta</p>
                  <p className="text-xl font-bold text-[#F2A900]">
                    {formatCurrency(remainingToGoal, currency)}
                  </p>
                </div>
                <div className="flex h-16 w-16 flex-col items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20">
                  <span className="text-lg font-extrabold">{Math.round(goalPct)}%</span>
                  <span className="text-[10px] text-slate-300">Meta</span>
                </div>
              </div>
            </div>

            <div className="mt-5">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#2583EB] to-[#60A5FA] transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.round(goalPct))}%` }}
                />
              </div>
            </div>
          </div>

          {/* Personal Coverage KPIs */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">Clientes en Mi Cartera</p>
                <Briefcase className="h-4 w-4 text-[#002F6C] dark:text-[#0098A6]" />
              </div>
              <p className="mt-2.5 text-2xl font-bold tabular-nums">
                {formatNumber(totalAssigned)}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                Objetivo asignado:{' '}
                <strong>{formatNumber(summary?.targetClientsCount ?? totalAssigned)}</strong>{' '}
                clientes
              </p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">Clientes Atendidos</p>
                <CheckCircle2 className="h-4 w-4 text-[#0098A6]" />
              </div>
              <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#0098A6]">
                {formatNumber(attendedClients)}{' '}
                <span className="text-sm font-normal text-slate-400">({coveragePct}%)</span>
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-[#0098A6]"
                  style={{ width: `${Math.min(100, coveragePct)}%` }}
                />
              </div>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">En Proceso / Con Acuerdo</p>
                <AlertTriangle className="h-4 w-4 text-[#F2A900]" />
              </div>
              <p className="mt-2.5 text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                {formatNumber(summary?.inPaymentProcessCount ?? summary?.promiseToPayCount ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Pagados: <strong>{formatNumber(summary?.paidCount ?? 0)}</strong> · Pendientes:{' '}
                <strong>{formatNumber(pendingClients)}</strong>
              </p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">Gestiones Hoy / Efectividad</p>
                <PhoneCall className="h-4 w-4 text-[#CE1126]" />
              </div>
              <p className="mt-2.5 text-2xl font-bold tabular-nums">
                {formatNumber(summary?.actionsToday ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Efectividad cartera:{' '}
                <strong>
                  {formatPercent(summary?.effectivenessRate ?? myPerf?.fulfillmentPercentage ?? 0, 1)}
                </strong>
              </p>
            </Card>
          </div>

          {/* 6-State Case Lifecycle Breakdown */}
          <Card>
            <CardHeader
              title="Distribución de Mis Casos por Estado"
              description="Conteo en vivo de los 6 estados oficiales del ciclo de vida"
            />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 text-center">
              {[
                { label: 'Nuevos', value: summary?.newCount ?? 0, color: 'text-slate-700 dark:text-slate-200' },
                { label: 'Trabajando', value: summary?.inProgressCount ?? 0, color: 'text-amber-600' },
                { label: 'Gestionados', value: summary?.managedCount ?? 0, color: 'text-[#2583EB]' },
                { label: 'Completados', value: summary?.completedCount ?? summary?.paidCount ?? 0, color: 'text-emerald-600' },
                { label: 'Castigados', value: summary?.writtenOffCount ?? 0, color: 'text-rose-600' },
                { label: 'Devueltos', value: summary?.returnedCount ?? 0, color: 'text-rose-700' },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <p className="text-[11px] font-medium text-slate-500">{s.label}</p>
                  <p className={`mt-1 text-xl font-extrabold tabular-nums ${s.color}`}>
                    {formatNumber(s.value)}
                  </p>
                </div>
              ))}
            </div>
          </Card>

          {/* Upcoming / Overdue Payment Plan Installment Alerts */}
          {(summary?.upcomingPlanInstallments?.length ?? 0) > 0 && (
            <Card>
              <CardHeader
                title={`Cuotas de Acuerdos por Vencer Hoy / Vencidas (${summary?.upcomingPlanInstallments?.length ?? 0})`}
                description="Acceso directo al caso para dar seguimiento o registrar el abono"
                action={
                  <Link
                    to="/my-portfolio"
                    className="text-xs font-semibold text-[#2583EB] hover:underline"
                  >
                    Abrir Mi Cartera →
                  </Link>
                }
              />
              <div className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                {summary!.upcomingPlanInstallments!.map((alert) => (
                  <div
                    key={alert.installmentId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {alert.debtorName}{' '}
                        <span className="font-mono text-xs font-normal text-slate-500">
                          ({alert.externalAccountNumber})
                        </span>
                      </p>
                      <p className="text-xs text-slate-500">
                        Cuota #{alert.installmentNumber} · Vence: {formatDate(alert.dueDate)} ·{' '}
                        <strong className="text-slate-800 dark:text-slate-200">
                          {formatCurrency(alert.remainingAmount, alert.currency)}
                        </strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={alert.isOverdue ? 'danger' : 'warning'}>
                        {alert.isOverdue ? 'Vencida' : 'Vence hoy'}
                      </Badge>
                      <Link to={`/my-portfolio?accountId=${alert.portfolioAccountId}`}>
                        <Button size="sm" variant="outline">
                          Gestionar / Pagar
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      {/* Collector's Overdue Promises */}
      <Card>
        <CardHeader
          title={`Mis Promesas Vencidas (${overduePromisesQuery.data?.length ?? 0})`}
          description="Seguimiento prioritario de compromisos registrados en tu cartera"
          action={
            <Link
              to="/collections"
              className="text-xs font-semibold text-[#002F6C] hover:underline dark:text-[#0098A6]"
            >
              Ver cobranzas →
            </Link>
          }
        />
        {overduePromisesQuery.isLoading ? (
          <div className="h-32 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
        ) : (overduePromisesQuery.data?.length ?? 0) === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-6 w-6 text-[#0098A6]" />}
            title="¡Excelente! Sin promesas vencidas"
            description="Continúa avanzando sobre tus clientes pendientes en Mi Cartera."
          />
        ) : (
          <div className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
            {(overduePromisesQuery.data ?? []).slice(0, 6).map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Préstamo #{item.loanId}
                  </p>
                  <p className="text-xs text-slate-500">{item.notes}</p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="font-semibold text-[#CE1126]">
                    {formatCurrency(item.promisedAmount, currency)}
                  </p>
                  <p className="text-xs text-slate-500">
                    Venció: {formatDateTime(item.promiseDate)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

// ============================================================================
// 2. ADMIN — TEAM PERFORMANCE & PORTFOLIO COMMAND CENTER
// ============================================================================
function AdminTeamPerformanceDashboard() {
  const [view, setView] = useState<'teams' | 'finance'>('teams');
  const [goalTarget, setGoalTarget] = useState<CollectorGoalTarget | null>(null);

  const teamPerfQuery = useTeamPerformanceDashboard(true);
  const summaryQuery = usePortfolioSummary(view === 'finance');
  const agingQuery = useAgingReport(view === 'finance');
  const clientsQuery = useClientsList(view === 'finance');
  const recentPaymentsQuery = usePaymentsPaged({ pageNumber: 1, pageSize: 5, sortDescending: true });

  const perf = teamPerfQuery.data;

  const teamChartData = useMemo(
    () =>
      (perf?.teams ?? []).map((t) => ({
        name: t.name,
        Meta: t.teamGoalAmount,
        Recolectado: t.collectedAmount,
      })),
    [perf?.teams],
  );

  const clientMetrics = useMemo(() => {
    const all = clientsQuery.data ?? [];
    const active = all.filter((c) => c.active).length;
    const riskData = [RiskLevel.Low, RiskLevel.Medium, RiskLevel.High, RiskLevel.Blocked].map(
      (level) => ({
        name: RISK_LEVEL_LABELS[level],
        value: all.filter((c) => c.riskLevel === level).length,
      }),
    );
    return { total: all.length, active, riskData };
  }, [clientsQuery.data]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Centro de Comando · Rendimiento de Equipos"
        description="Supervisión en vivo de metas por equipo, recolección por gestor y salud financiera global."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/teams">
              <Button variant="secondary" leftIcon={<UsersRound className="h-4 w-4" />}>
                Gestionar Equipos
              </Button>
            </Link>
            <Link to="/portfolios">
              <Button variant="outline" leftIcon={<FolderKanban className="h-4 w-4" />}>
                Importar Cartera
              </Button>
            </Link>
            <Button
              variant="outline"
              onClick={() => {
                void teamPerfQuery.refetch();
                if (view === 'finance') {
                  void summaryQuery.refetch();
                  void agingQuery.refetch();
                }
              }}
              isLoading={teamPerfQuery.isFetching || summaryQuery.isFetching}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              Actualizar
            </Button>
          </div>
        }
      />

      {/* Admin View Switcher */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setView('teams')}
          className={`inline-flex items-center gap-2 rounded-[10px] px-4 py-2 text-sm font-semibold transition-all duration-150 cursor-pointer ${
            view === 'teams'
              ? 'bg-[#2583EB] text-white shadow-xs'
              : 'text-slate-600 hover:bg-[#EAF3FC] hover:text-[#092B59] dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Trophy className="h-4 w-4" />
          Rendimiento de Equipos y Gestores
        </button>
        <button
          type="button"
          onClick={() => setView('finance')}
          className={`inline-flex items-center gap-2 rounded-[10px] px-4 py-2 text-sm font-semibold transition-all duration-150 cursor-pointer ${
            view === 'finance'
              ? 'bg-[#2583EB] text-white shadow-xs'
              : 'text-slate-600 hover:bg-[#EAF3FC] hover:text-[#092B59] dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          Cartera Crediticia y Finanzas
        </button>
      </div>

      {view === 'teams' ? (
        teamPerfQuery.isLoading ? (
          <CardSkeleton count={4} />
        ) : teamPerfQuery.isError ? (
          <ErrorState
            error={teamPerfQuery.error}
            title="No se pudo cargar el rendimiento de equipos"
            onRetry={() => void teamPerfQuery.refetch()}
          />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-500">Recolectado Global vs Meta</p>
                  <DollarSign className="h-4 w-4 text-[#0098A6]" />
                </div>
                <p className="mt-2 text-2xl font-bold tabular-nums text-[#0098A6]">
                  {formatCurrency(perf?.globalCollectedAmount)}
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  Meta: <strong>{formatCurrency(perf?.globalGoalAmount)}</strong> (
                  {formatPercent(perf?.globalCompletionPercentage, 1)})
                </p>
              </Card>

              <Card>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-500">Equipos / Gestores Activos</p>
                  <UsersRound className="h-4 w-4 text-[#002F6C] dark:text-[#38D4E2]" />
                </div>
                <p className="mt-2 text-2xl font-bold tabular-nums">
                  {formatNumber(perf?.totalTeams)}{' '}
                  <span className="text-sm font-normal text-slate-400">
                    / {formatNumber(perf?.activeCollectors)} gestores
                  </span>
                </p>
                <Link
                  to="/teams"
                  className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#002F6C] hover:underline dark:text-[#0098A6]"
                >
                  Configurar equipos <ArrowUpRight className="h-3 w-3" />
                </Link>
              </Card>

              <Card>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-500">Clientes Atendidos / Asignados</p>
                  <CheckCircle2 className="h-4 w-4 text-[#0098A6]" />
                </div>
                <p className="mt-2 text-2xl font-bold tabular-nums">
                  {formatNumber(perf?.totalAttendedClients)}{' '}
                  <span className="text-sm font-normal text-slate-400">
                    / {formatNumber(perf?.totalAssignedClients)}
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Cobertura:{' '}
                  <strong>
                    {perf && perf.totalAssignedClients > 0
                      ? `${Math.round((perf.totalAttendedClients / perf.totalAssignedClients) * 100)}%`
                      : '0%'}
                  </strong>
                </p>
              </Card>

              <Card>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-500">Cumplimiento Global</p>
                  <Trophy className="h-4 w-4 text-[#F2A900]" />
                </div>
                <p className="mt-2 text-2xl font-bold tabular-nums text-[#002F6C] dark:text-white">
                  {formatPercent(perf?.globalCompletionPercentage, 1)}
                </p>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-[#0098A6]"
                    style={{
                      width: `${Math.min(100, Math.round(perf?.globalCompletionPercentage ?? 0))}%`,
                    }}
                  />
                </div>
              </Card>
            </div>

            {/* Chart: Meta vs Recolectado por Equipo */}
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-7">
                <CardHeader
                  title="Meta vs Recolectado por Equipo"
                  description="Comparativa de avance financiero por equipo de cobros"
                />
                {teamChartData.length === 0 ? (
                  <EmptyState
                    icon={<UsersRound className="h-6 w-6" />}
                    title="Aún no hay equipos configurados"
                    description="Crea equipos de gestores para comparar su desempeño aquí."
                  />
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={teamChartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                        <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip formatter={(val) => formatCurrency(Number(val))} />
                        <Legend />
                        <Bar dataKey="Meta" fill="#092B59" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="Recolectado" fill="#2583EB" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>

              <Card className="lg:col-span-5">
                <CardHeader
                  title="Ranking de Equipos"
                  description="Ordenado por porcentaje de cumplimiento de meta"
                />
                {(perf?.teams.length ?? 0) === 0 ? (
                  <EmptyState title="Sin equipos registrados" />
                ) : (
                  <div className="space-y-4">
                    {[...(perf?.teams ?? [])]
                      .sort((a, b) => b.goalCompletionPercentage - a.goalCompletionPercentage)
                      .map((team, idx) => (
                        <div key={team.id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              #{idx + 1} {team.name}
                            </span>
                            <span className="font-bold tabular-nums text-[#0098A6]">
                              {formatPercent(team.goalCompletionPercentage, 1)}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className="h-full rounded-full bg-[#0098A6]"
                              style={{
                                width: `${Math.min(100, Math.round(team.goalCompletionPercentage))}%`,
                              }}
                            />
                          </div>
                          <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                            <span>
                              {formatCurrency(team.collectedAmount, team.currency)} /{' '}
                              {formatCurrency(team.teamGoalAmount, team.currency)}
                            </span>
                            <span>
                              Atendidos: {team.totalAttendedClients}/{team.totalAssignedClients}
                            </span>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </Card>
            </div>

            {/* Individual Collector Collection Table */}
            <Card padding={false} className="overflow-hidden">
              <div className="p-5 pb-3">
                <CardHeader
                  title="Recolección en Vivo por Gestor"
                  description="Detalle de cuánto está recolectando cada gestor, cobertura de clientes y asignación directa de metas"
                  className="mb-0"
                />
              </div>
              {(perf?.collectors.length ?? 0) === 0 ? (
                <div className="p-5">
                  <EmptyState title="Sin gestores activos registrados" />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
                    <thead className="bg-slate-50/80 dark:bg-slate-950/60">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                          Gestor / Equipo
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                          Clientes (Atend. / Cartera)
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                          Recolectado
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                          Meta / Avance
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                          Vencimiento
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                          Meta
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums dark:divide-slate-800">
                      {(perf?.collectors ?? []).map((col) => (
                        <tr key={col.userId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {col.fullName}
                            </p>
                            <p className="text-xs text-slate-500">
                              @{col.username} · {col.teamName || 'Sin equipo'}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="font-semibold">{col.attendedClientsCount}</span> /{' '}
                            {col.assignedClientsCount}
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-[#0098A6]">
                            {formatCurrency(col.collectedAmount)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <p className="font-medium">{formatCurrency(col.collectionGoalAmount)}</p>
                            <Badge
                              tone={
                                col.goalCompletionPercentage >= 80
                                  ? 'success'
                                  : col.goalCompletionPercentage >= 50
                                    ? 'warning'
                                    : 'danger'
                              }
                            >
                              {formatPercent(col.goalCompletionPercentage, 1)}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                            {formatDate(col.goalDueDate)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setGoalTarget({
                                  userId: col.userId,
                                  fullName: col.fullName,
                                  username: col.username,
                                  collectionGoalAmount: col.collectionGoalAmount,
                                  targetClientsCount: col.targetClientsCount,
                                  goalDueDate: col.goalDueDate,
                                  teamId: col.teamId,
                                })
                              }
                              leftIcon={<Target className="h-3.5 w-3.5" />}
                            >
                              Ajustar
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <AdminGovernanceWidgets />
          </>
        )
      ) : (
        /* Admin Finance & Credit Tab */
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <p className="text-xs text-slate-500">Clientes Activos / Total</p>
              <p className="mt-2 text-2xl font-bold tabular-nums">
                {formatNumber(clientMetrics.active)} / {formatNumber(clientMetrics.total)}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Cartera Vigente</p>
              <p className="mt-2 text-2xl font-bold tabular-nums">
                {formatCurrency(summaryQuery.data?.currentOutstandingBalance)}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Cartera Vencida</p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-[#CE1126]">
                {formatCurrency(summaryQuery.data?.totalOverdue)}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Total Recaudado Préstamos</p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-[#0098A6]">
                {formatCurrency(summaryQuery.data?.totalCollected)}
              </p>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader title="Antigüedad de Mora (Aging)" />
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={agingQuery.data ?? []}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                    <XAxis dataKey="bucket" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(val) => formatCurrency(Number(val))} />
                    <Bar dataKey="balance" name="Saldo" fill="#2583EB" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader title="Actividad Reciente de Pagos" />
              <div className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                {(recentPaymentsQuery.data?.items ?? []).map((payment) => (
                  <div key={payment.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-mono font-semibold">{payment.receiptNumber}</p>
                      <p className="text-xs text-slate-500">
                        {PAYMENT_METHOD_LABELS[payment.paymentMethod]}
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums">
                      {formatCurrency(payment.totalPaid)}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      <CollectorGoalModal
        open={Boolean(goalTarget)}
        onClose={() => setGoalTarget(null)}
        target={goalTarget}
      />
    </div>
  );
}

// ============================================================================
// 3. ANALYST — INTELLIGENCE, RISK & QUALITY AUDIT DASHBOARD (BI)
// ============================================================================
function AnalystIntelligenceDashboard() {
  const summaryQuery = usePortfolioSummary(true);
  const agingQuery = useAgingReport(true);
  const clientsQuery = useClientsList(true);
  const loansQuery = useLoansList(true);
  const teamPerfQuery = useTeamPerformanceDashboard(true);
  const overduePromisesQuery = useOverduePromises();

  const clientMetrics = useMemo(() => {
    const all = clientsQuery.data ?? [];
    const active = all.filter((c) => c.active).length;
    const riskData = [RiskLevel.Low, RiskLevel.Medium, RiskLevel.High, RiskLevel.Blocked].map(
      (level) => ({
        name: RISK_LEVEL_LABELS[level],
        value: all.filter((c) => c.riskLevel === level).length,
      }),
    );
    return { total: all.length, active, riskData };
  }, [clientsQuery.data]);

  const loanStatusData = useMemo(() => {
    const loans = loansQuery.data ?? [];
    return [
      LoanStatus.Requested,
      LoanStatus.Approved,
      LoanStatus.Current,
      LoanStatus.Overdue,
      LoanStatus.Paid,
      LoanStatus.WrittenOff,
    ]
      .map((status, idx) => ({
        name: LOAN_STATUS_LABELS[status],
        value: loans.filter((l) => l.status === status).length,
        color: STATUS_COLORS[idx] ?? '#0098A6',
      }))
      .filter((item) => item.value > 0);
  }, [loansQuery.data]);

  // Early-warning radar: collectors below 50% of goal with <= 10 days remaining
  const atRiskCollectors = useMemo(() => {
    return (teamPerfQuery.data?.collectors ?? []).filter(
      (c) =>
        c.collectionGoalAmount > 0 &&
        c.goalCompletionPercentage < 50 &&
        (c.daysRemaining === null || c.daysRemaining === undefined || c.daysRemaining <= 10),
    );
  }, [teamPerfQuery.data?.collectors]);

  const portfolio = summaryQuery.data;
  const totalBalance = (portfolio?.currentOutstandingBalance ?? 0) + (portfolio?.totalOverdue ?? 0);
  const delinquencyRate =
    totalBalance > 0 ? ((portfolio?.totalOverdue ?? 0) / totalBalance) * 100 : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inteligencia de Cartera, Riesgo y Calidad"
        description="Panel analítico de riesgo crediticio, alertas tempranas de cumplimiento y auditoría de recuperación."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/loans/new">
              <Button leftIcon={<FileSpreadsheet className="h-4 w-4" />}>
                Simular / Originar Crédito
              </Button>
            </Link>
            <Link to="/reports">
              <Button variant="outline" leftIcon={<BarChart3 className="h-4 w-4" />}>
                Exportar Reportes
              </Button>
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">Índice de Morosidad</p>
            <AlertTriangle className="h-4 w-4 text-[#CE1126]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#CE1126]">
            {formatPercent(delinquencyRate, 2)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Vencido: {formatCurrency(portfolio?.totalOverdue)}
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">Cumplimiento de Metas (Equipos)</p>
            <TrendingUp className="h-4 w-4 text-[#0098A6]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#0098A6]">
            {formatPercent(teamPerfQuery.data?.globalCompletionPercentage ?? 0, 1)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Auditoría solo lectura · {teamPerfQuery.data?.totalTeams ?? 0} equipo(s)
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">Alertas de Metas en Riesgo</p>
            <ShieldAlert className="h-4 w-4 text-[#F2A900]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {formatNumber(atRiskCollectors.length)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Gestores bajo 50% próximos a cierre</p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">Promesas Vencidas / Clientes</p>
            <Users className="h-4 w-4 text-[#002F6C] dark:text-[#38D4E2]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {formatNumber(overduePromisesQuery.data?.length ?? 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Clientes activos: {formatNumber(clientMetrics.active)} / {formatNumber(clientMetrics.total)}
          </p>
        </Card>
      </div>

      {/* Early Warning Risk Radar */}
      {atRiskCollectors.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-950/20">
          <CardHeader
            title={`Radar de Alertas Tempranas (${atRiskCollectors.length} gestor(es) en riesgo de meta)`}
            description="Detección analítica para escalar al Administrador y balancear asignaciones antes del cierre"
            action={<Badge tone="warning">Auditoría Analyst</Badge>}
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {atRiskCollectors.map((col) => (
              <div
                key={col.userId}
                className="rounded-xl border border-amber-200 bg-white p-3.5 text-xs dark:border-amber-900/50 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {col.fullName}
                  </span>
                  <Badge tone="danger">{formatPercent(col.goalCompletionPercentage, 0)}</Badge>
                </div>
                <p className="mt-1 text-slate-500">
                  {col.teamName || 'Sin equipo'} · Atendidos: {col.attendedClientsCount}/
                  {col.assignedClientsCount}
                </p>
                <p className="mt-1 font-medium tabular-nums">
                  {formatCurrency(col.collectedAmount)} / {formatCurrency(col.collectionGoalAmount)}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Charts: Aging + Client Risk + Loan Status */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title="Antigüedad de Mora (Aging)"
            description="Tramos de atraso de toda la cartera crediticia"
          />
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={agingQuery.data ?? []}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="bucket" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val) => formatCurrency(Number(val))} />
                <Bar dataKey="balance" name="Saldo" fill="#002F6C" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader title="Distribución de Riesgo de Clientes" />
          {clientMetrics.total === 0 ? (
            <EmptyState title="Sin clientes registrados" />
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={clientMetrics.riskData.filter((d) => d.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {clientMetrics.riskData.map((entry, idx) => (
                      <Cell key={entry.name} fill={RISK_COLORS[idx % RISK_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-2 flex flex-wrap justify-center gap-3 text-xs">
            {loanStatusData.map((item) => (
              <span key={item.name} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                {item.name}: <strong>{item.value}</strong>
              </span>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

// ============================================================================
// ENTRYPOINT — STRICT ROLE-BASED DASHBOARD DISPATCHER
// ============================================================================
export function DashboardPage() {
  const { user } = useAuth();

  if (user?.role === AppRoles.SuperAdmin) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Panel de Plataforma SaaS · SuperAdmin"
          description="Administración global de empresas (tenants), usuarios y carteras de la plataforma CreditFlow."
          actions={
            <Link to="/tenants">
              <Button leftIcon={<UsersRound className="h-4 w-4" />}>Gestionar Empresas</Button>
            </Link>
          }
        />
        <Card>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Tu rol <strong className="text-[#092B59] dark:text-white">SuperAdmin</strong> administra
            empresas multi-tenant y configuraciones globales. Usa{' '}
            <Link to="/tenants" className="font-semibold text-[#2583EB] hover:underline">
              Empresas (Tenants)
            </Link>{' '}
            para aprobar, activar o suspender inquilinos.
          </p>
        </Card>
      </div>
    );
  }

  if (user?.role === AppRoles.Collector) {
    return <CollectorGoalDashboard />;
  }

  if (user?.role === AppRoles.Analyst) {
    return <AnalystIntelligenceDashboard />;
  }

  return <AdminTeamPerformanceDashboard />;
}
