export const AppRoles = {
  SuperAdmin: 'SuperAdmin',
  TenantAdmin: 'TenantAdmin',
  Admin: 'Admin', // Legacy alias mapped to TenantAdmin on backend
  Supervisor: 'Supervisor',
  Analyst: 'Analyst',
  Collector: 'Collector',
} as const;

export type AppRole = (typeof AppRoles)[keyof typeof AppRoles];

const PLATFORM_AND_TENANT_ADMIN_ROLES: readonly AppRole[] = [
  AppRoles.SuperAdmin,
  AppRoles.TenantAdmin,
  AppRoles.Admin,
];

const ADMIN_AND_SUPERVISOR_ROLES: readonly AppRole[] = [
  ...PLATFORM_AND_TENANT_ADMIN_ROLES,
  AppRoles.Supervisor,
];

const TENANT_ADMIN_ROLES: readonly AppRole[] = [AppRoles.TenantAdmin, AppRoles.Admin];

export const SecurityPolicies = {
  SuperAdminOnly: 'SuperAdminOnly',
  AdminOnly: 'AdminOnly',
  CanManageUsers: 'CanManageUsers',
  CanManageTeams: 'CanManageTeams',
  CanViewTeamPerformance: 'CanViewTeamPerformance',
  CanManagePortfolios: 'CanManagePortfolios',
  CanViewAllPortfolios: 'CanViewAllPortfolios',
  CanWorkAssignedPortfolio: 'CanWorkAssignedPortfolio',
  CanManageCredits: 'CanManageCredits',
  CanRegisterPayments: 'CanRegisterPayments',
  CanManageCollections: 'CanManageCollections',
  CanViewReports: 'CanViewReports',
  CanApproveOperations: 'CanApproveOperations',
  CanManageCardSales: 'CanManageCardSales',
  CanExportReports: 'CanExportReports',
  CanManageWfm: 'CanManageWfm',
} as const;

export type SecurityPolicy = (typeof SecurityPolicies)[keyof typeof SecurityPolicies];

/**
 * Exact 1:1 mirror of CreditFlow .NET 10 multi-tenant authorization policies in Program.cs.
 */
export const POLICY_ROLES: Record<SecurityPolicy, readonly AppRole[]> = {
  [SecurityPolicies.SuperAdminOnly]: [AppRoles.SuperAdmin],
  [SecurityPolicies.AdminOnly]: PLATFORM_AND_TENANT_ADMIN_ROLES,
  [SecurityPolicies.CanManageUsers]: PLATFORM_AND_TENANT_ADMIN_ROLES,
  [SecurityPolicies.CanManageTeams]: ADMIN_AND_SUPERVISOR_ROLES,
  [SecurityPolicies.CanViewTeamPerformance]: [...ADMIN_AND_SUPERVISOR_ROLES, AppRoles.Analyst],
  [SecurityPolicies.CanManagePortfolios]: ADMIN_AND_SUPERVISOR_ROLES,
  [SecurityPolicies.CanViewAllPortfolios]: [...ADMIN_AND_SUPERVISOR_ROLES, AppRoles.Analyst],
  [SecurityPolicies.CanWorkAssignedPortfolio]: [...ADMIN_AND_SUPERVISOR_ROLES, AppRoles.Collector],
  [SecurityPolicies.CanManageCredits]: [...TENANT_ADMIN_ROLES, AppRoles.Supervisor, AppRoles.Analyst],
  [SecurityPolicies.CanRegisterPayments]: [
    ...TENANT_ADMIN_ROLES,
    AppRoles.Supervisor,
    AppRoles.Analyst,
    AppRoles.Collector,
  ],
  [SecurityPolicies.CanManageCollections]: [
    ...TENANT_ADMIN_ROLES,
    AppRoles.Supervisor,
    AppRoles.Collector,
  ],
  [SecurityPolicies.CanViewReports]: [
    ...TENANT_ADMIN_ROLES,
    AppRoles.Supervisor,
    AppRoles.Analyst,
    AppRoles.Collector,
  ],
  [SecurityPolicies.CanApproveOperations]: ADMIN_AND_SUPERVISOR_ROLES,
  [SecurityPolicies.CanManageCardSales]: [
    ...TENANT_ADMIN_ROLES,
    AppRoles.Supervisor,
    AppRoles.Collector,
  ],
  [SecurityPolicies.CanExportReports]: [...ADMIN_AND_SUPERVISOR_ROLES, AppRoles.Analyst],
  [SecurityPolicies.CanManageWfm]: ADMIN_AND_SUPERVISOR_ROLES,
};

export const ANALYST_MAX_LOAN_AMOUNT = 200_000;

export type RoleSubject = string | { role?: string | null } | null | undefined;

function extractRole(subject: RoleSubject): string | null {
  if (!subject) return null;
  if (typeof subject === 'string') return subject;
  return subject.role ?? null;
}

export function hasPermission(subject: RoleSubject, policy: SecurityPolicy): boolean {
  const role = extractRole(subject);
  if (!role) return false;
  const allowedRoles = POLICY_ROLES[policy];
  return allowedRoles.some((allowed) => allowed.toLowerCase() === role.toLowerCase());
}

export function isAdminRole(subject: RoleSubject): boolean {
  return hasPermission(subject, SecurityPolicies.AdminOnly);
}

export function isSuperAdminRole(subject: RoleSubject): boolean {
  return hasPermission(subject, SecurityPolicies.SuperAdminOnly);
}

export function getDefaultRouteForRole(subject: RoleSubject): string {
  const role = extractRole(subject);
  if (!role) return '/dashboard';
  if (role.toLowerCase() === AppRoles.SuperAdmin.toLowerCase()) return '/tenants';
  if (role.toLowerCase() === AppRoles.Collector.toLowerCase()) return '/my-day';
  return '/dashboard';
}

export function formatRoleLabel(role: string | null | undefined): string {
  if (!role) return 'Sin rol';
  switch (role) {
    case AppRoles.SuperAdmin:
      return 'SuperAdmin';
    case AppRoles.TenantAdmin:
    case AppRoles.Admin:
      return 'Administrador';
    case AppRoles.Supervisor:
      return 'Supervisor';
    case AppRoles.Analyst:
      return 'Analista';
    case AppRoles.Collector:
      return 'Agente';
    default:
      return role;
  }
}
