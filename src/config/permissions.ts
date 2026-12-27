export const AppRoles = {
  SuperAdmin: 'SuperAdmin',
  TenantAdmin: 'TenantAdmin',
  Admin: 'Admin', // Legacy alias mapped to TenantAdmin on backend
  Supervisor: 'Supervisor',
  Analyst: 'Analyst',
  Collector: 'Collector',
  Auditor: 'Auditor',
} as const;

export type AppRole = (typeof AppRoles)[keyof typeof AppRoles];

const PLATFORM_AND_TENANT_ADMIN_ROLES: readonly AppRole[] = [
  AppRoles.SuperAdmin,
  AppRoles.TenantAdmin,
  AppRoles.Admin,
];

const TENANT_ADMIN_ROLES: readonly AppRole[] = [AppRoles.TenantAdmin, AppRoles.Admin];

const TENANT_ADMIN_AND_SUPERVISOR_ROLES: readonly AppRole[] = [
  ...TENANT_ADMIN_ROLES,
  AppRoles.Supervisor,
];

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
  CanViewAuditLogs: 'CanViewAuditLogs',
} as const;

export type SecurityPolicy = (typeof SecurityPolicies)[keyof typeof SecurityPolicies];

/**
 * Exact 1:1 mirror of CreditFlow .NET 10 multi-tenant authorization policies in Program.cs.
 * SuperAdmin (Backoffice) ONLY manages Tenants & Users — operational BPO modules are exclusively for tenant roles.
 */
export const POLICY_ROLES: Record<SecurityPolicy, readonly AppRole[]> = {
  [SecurityPolicies.SuperAdminOnly]: [AppRoles.SuperAdmin],
  [SecurityPolicies.AdminOnly]: TENANT_ADMIN_ROLES,
  [SecurityPolicies.CanManageUsers]: PLATFORM_AND_TENANT_ADMIN_ROLES,
  [SecurityPolicies.CanManageTeams]: TENANT_ADMIN_AND_SUPERVISOR_ROLES,
  [SecurityPolicies.CanViewTeamPerformance]: [...TENANT_ADMIN_AND_SUPERVISOR_ROLES, AppRoles.Analyst, AppRoles.Auditor],
  [SecurityPolicies.CanManagePortfolios]: TENANT_ADMIN_AND_SUPERVISOR_ROLES,
  [SecurityPolicies.CanViewAllPortfolios]: [...TENANT_ADMIN_AND_SUPERVISOR_ROLES, AppRoles.Analyst, AppRoles.Auditor],
  [SecurityPolicies.CanWorkAssignedPortfolio]: [...TENANT_ADMIN_AND_SUPERVISOR_ROLES, AppRoles.Collector],
  [SecurityPolicies.CanManageCredits]: [...TENANT_ADMIN_AND_SUPERVISOR_ROLES, AppRoles.Analyst],
  [SecurityPolicies.CanRegisterPayments]: [
    ...TENANT_ADMIN_AND_SUPERVISOR_ROLES,
    AppRoles.Analyst,
    AppRoles.Collector,
  ],
  [SecurityPolicies.CanManageCollections]: [
    ...TENANT_ADMIN_AND_SUPERVISOR_ROLES,
    AppRoles.Collector,
  ],
  [SecurityPolicies.CanViewReports]: [
    ...TENANT_ADMIN_AND_SUPERVISOR_ROLES,
    AppRoles.Analyst,
    AppRoles.Collector,
    AppRoles.Auditor,
  ],
  [SecurityPolicies.CanApproveOperations]: TENANT_ADMIN_AND_SUPERVISOR_ROLES,
  [SecurityPolicies.CanManageCardSales]: [
    ...TENANT_ADMIN_AND_SUPERVISOR_ROLES,
    AppRoles.Collector,
  ],
  [SecurityPolicies.CanExportReports]: [...TENANT_ADMIN_AND_SUPERVISOR_ROLES, AppRoles.Analyst, AppRoles.Auditor],
  [SecurityPolicies.CanManageWfm]: TENANT_ADMIN_AND_SUPERVISOR_ROLES,
  [SecurityPolicies.CanViewAuditLogs]: [...TENANT_ADMIN_AND_SUPERVISOR_ROLES, AppRoles.Auditor],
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
  if (role.toLowerCase() === AppRoles.Auditor.toLowerCase()) return '/audit';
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
    case AppRoles.Auditor:
      return 'Auditor';
    default:
      return role;
  }
}
