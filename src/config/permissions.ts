export const AppRoles = {
  SuperAdmin: 'SuperAdmin',
  TenantAdmin: 'TenantAdmin',
  Admin: 'Admin', // Legacy alias mapped to TenantAdmin on backend
  Analyst: 'Analyst',
  Collector: 'Collector',
} as const;

export type AppRole = (typeof AppRoles)[keyof typeof AppRoles];

const ADMIN_ROLES: readonly AppRole[] = [
  AppRoles.SuperAdmin,
  AppRoles.TenantAdmin,
  AppRoles.Admin,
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
} as const;

export type SecurityPolicy = (typeof SecurityPolicies)[keyof typeof SecurityPolicies];

/**
 * Exact mirror of CreditFlow .NET 10 multi-tenant authorization policies.
 * Backend defines Admin as alias of TenantAdmin; SuperAdmin has global tenant management.
 */
export const POLICY_ROLES: Record<SecurityPolicy, readonly AppRole[]> = {
  [SecurityPolicies.SuperAdminOnly]: [AppRoles.SuperAdmin],
  [SecurityPolicies.AdminOnly]: ADMIN_ROLES,
  [SecurityPolicies.CanManageUsers]: ADMIN_ROLES,
  [SecurityPolicies.CanManageTeams]: ADMIN_ROLES,
  [SecurityPolicies.CanViewTeamPerformance]: [...ADMIN_ROLES, AppRoles.Analyst],
  [SecurityPolicies.CanManagePortfolios]: ADMIN_ROLES,
  [SecurityPolicies.CanViewAllPortfolios]: [...ADMIN_ROLES, AppRoles.Analyst],
  [SecurityPolicies.CanWorkAssignedPortfolio]: [...ADMIN_ROLES, AppRoles.Collector],
  [SecurityPolicies.CanManageCredits]: [...ADMIN_ROLES, AppRoles.Analyst],
  [SecurityPolicies.CanRegisterPayments]: [...ADMIN_ROLES, AppRoles.Analyst, AppRoles.Collector],
  [SecurityPolicies.CanManageCollections]: [...ADMIN_ROLES, AppRoles.Collector],
  [SecurityPolicies.CanViewReports]: [...ADMIN_ROLES, AppRoles.Analyst, AppRoles.Collector],
};

export const ANALYST_MAX_LOAN_AMOUNT = 200_000;

export function hasPermission(role: string | null | undefined, policy: SecurityPolicy): boolean {
  if (!role) return false;
  const allowedRoles = POLICY_ROLES[policy];
  return allowedRoles.some((allowed) => allowed.toLowerCase() === role.toLowerCase());
}

export function isAdminRole(role: string | null | undefined): boolean {
  return hasPermission(role, SecurityPolicies.AdminOnly);
}

export function isSuperAdminRole(role: string | null | undefined): boolean {
  return hasPermission(role, SecurityPolicies.SuperAdminOnly);
}

export function formatRoleLabel(role: string | null | undefined): string {
  if (!role) return 'Sin rol';
  switch (role) {
    case AppRoles.SuperAdmin:
      return 'SuperAdmin';
    case AppRoles.TenantAdmin:
    case AppRoles.Admin:
      return 'Administrador';
    case AppRoles.Analyst:
      return 'Analista';
    case AppRoles.Collector:
      return 'Gestor (Collector)';
    default:
      return role;
  }
}
