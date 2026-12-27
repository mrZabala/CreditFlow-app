import { Navigate, Route, Routes } from 'react-router-dom';
import { getDefaultRouteForRole, SecurityPolicies } from '@/config/permissions';
import { AppLayout } from '@/layouts/AppLayout';
import { useAuth } from '@/features/auth/AuthContext';
import { ProtectedRoute } from '@/features/auth/components/RequirePermission';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
import { ForbiddenPage } from '@/features/auth/pages/ForbiddenPage';
import { ProfilePage } from '@/features/auth/pages/ProfilePage';
import { DashboardPage } from '@/features/reports/pages/DashboardPage';
import { ReportsPage } from '@/features/reports/pages/ReportsPage';
import { ClientsListPage } from '@/features/clients/pages/ClientsListPage';
import { ClientDetailPage } from '@/features/clients/pages/ClientDetailPage';
import { LoanProductsPage } from '@/features/loan-products/pages/LoanProductsPage';
import { LoansListPage } from '@/features/loans/pages/LoansListPage';
import { CreateLoanPage } from '@/features/loans/pages/CreateLoanPage';
import { LoanDetailPage } from '@/features/loans/pages/LoanDetailPage';
import { InstallmentsPage } from '@/features/installments/pages/InstallmentsPage';
import { PaymentsPage } from '@/features/payments/pages/PaymentsPage';
import { CollectionsPage } from '@/features/collections/pages/CollectionsPage';
import { NotificationsPage } from '@/features/notifications/pages/NotificationsPage';
import { SettingsPage } from '@/features/settings/pages/SettingsPage';
import { UsersManagementPage } from '@/features/users/pages/UsersManagementPage';
import { PortfoliosListPage } from '@/features/portfolios/pages/PortfoliosListPage';
import { PortfolioDetailPage } from '@/features/portfolios/pages/PortfolioDetailPage';
import { MyPortfolioPage } from '@/features/portfolios/pages/MyPortfolioPage';
import { TeamsManagementPage } from '@/features/teams/pages/TeamsManagementPage';
import { AttendanceManagementPage } from '@/features/attendance/pages/AttendanceManagementPage';
import { TenantOnboardPage } from '@/features/tenants/pages/TenantOnboardPage';
import { TenantsManagementPage } from '@/features/tenants/pages/TenantsManagementPage';
import { MyDayPage } from '@/features/work-queue/pages/MyDayPage';
import { CardSalesPipelinePage } from '@/features/card-sales/pages/CardSalesPipelinePage';
import { AssignmentPage } from '@/features/assignment/pages/AssignmentPage';
import { EnterpriseHubPage } from '@/features/enterprise/pages/EnterpriseHubPage';
import { DebtorPortalPage } from '@/features/enterprise/pages/DebtorPortalPage';
import { LegalCollectionsPage } from '@/features/legal/pages/LegalCollectionsPage';
import { SupervisorCrmPage } from '@/features/supervisor/pages/SupervisorCrmPage';
import { AuditCenterPage } from '@/features/audit/pages/AuditCenterPage';

function RoleHomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={getDefaultRouteForRole(user)} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Public Auth, Debtor Autopayment Portal & Company Onboarding Routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/pay/:token" element={<DebtorPortalPage />} />
      <Route path="/onboard" element={<TenantOnboardPage />} />
      <Route path="/register" element={<Navigate to="/login" replace />} />

      {/* Protected Enterprise Routes with Strict Role Boundaries */}
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<RoleHomeRedirect />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanViewReports}>
              <DashboardPage />
            </ProtectedRoute>
          }
        />

        {/* Mi Día / Cola de Trabajo */}
        <Route
          path="/my-day"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanWorkAssignedPortfolio}>
              <MyDayPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-portfolio"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanWorkAssignedPortfolio}>
              <MyPortfolioPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/card-sales"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanManageCardSales}>
              <CardSalesPipelinePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/assignment"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanManagePortfolios}>
              <AssignmentPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/enterprise"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanApproveOperations}>
              <EnterpriseHubPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/legal"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanApproveOperations}>
              <LegalCollectionsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/supervisor-crm"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanViewAllPortfolios}>
              <SupervisorCrmPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/audit"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanViewAuditLogs}>
              <AuditCenterPage />
            </ProtectedRoute>
          }
        />

        {/* Portfolios Management */}
        <Route
          path="/portfolios"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanViewAllPortfolios}>
              <PortfoliosListPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/portfolios/:id"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanViewAllPortfolios}>
              <PortfolioDetailPage />
            </ProtectedRoute>
          }
        />

        {/* Clients 360° — accessible by Agents (isolated), Supervisors & Admins */}
        <Route
          path="/clients"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanWorkAssignedPortfolio}>
              <ClientsListPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/clients/:id"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanWorkAssignedPortfolio}>
              <ClientDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/loan-products"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanManageCredits}>
              <LoanProductsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/loans"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanManageCredits}>
              <LoansListPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/loans/new"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanManageCredits}>
              <CreateLoanPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/loans/:id"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanManageCredits}>
              <LoanDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/installments"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanManageCredits}>
              <InstallmentsPage />
            </ProtectedRoute>
          }
        />

        {/* Payments & Collections */}
        <Route
          path="/payments"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanRegisterPayments}>
              <PaymentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/collections"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanManageCollections}>
              <CollectionsPage />
            </ProtectedRoute>
          }
        />

        {/* Reports (role-scoped content) */}
        <Route
          path="/reports"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanViewReports}>
              <ReportsPage />
            </ProtectedRoute>
          }
        />

        <Route path="/notifications" element={<NotificationsPage />} />

        {/* Exclusively AdminOnly */}
        <Route
          path="/users"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanManageUsers}>
              <UsersManagementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teams"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanViewTeamPerformance}>
              <TeamsManagementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/attendance"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.CanManageWfm}>
              <AttendanceManagementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/tenants"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.SuperAdminOnly}>
              <TenantsManagementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute requiredPermission={SecurityPolicies.AdminOnly}>
              <SettingsPage />
            </ProtectedRoute>
          }
        />

        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/403" element={<ForbiddenPage />} />
      </Route>

      <Route path="*" element={<RoleHomeRedirect />} />
    </Routes>
  );
}
