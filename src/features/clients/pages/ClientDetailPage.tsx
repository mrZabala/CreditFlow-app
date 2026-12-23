import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, FileSpreadsheet, Mail, MapPin, Pencil, Phone, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { SecurityPolicies } from '@/config/permissions';
import { isApiError } from '@/lib/errorNormalizer';
import { LoanStatus } from '@/types/enums';
import { formatCurrency, formatDate } from '@/utils/formatters';
import { Badge, LoanStatusBadge, RiskLevelBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import {
  CardSkeleton,
  EmptyState,
  ErrorState,
  PageHeader,
  TableSkeleton,
} from '@/components/common/States';
import { ConfirmDialog } from '@/components/modals/Modal';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { ClientFormModal } from '@/features/clients/components/ClientFormModal';
import { useClientDetail, useDeleteClient } from '@/features/clients/hooks';
import { useLoansByClient } from '@/features/loans/hooks';

export function ClientDetailPage() {
  const { id } = useParams();
  const clientId = Number(id);
  const navigate = useNavigate();

  const clientQuery = useClientDetail(clientId);
  const loansQuery = useLoansByClient(clientId);
  const deleteMutation = useDeleteClient();

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (clientQuery.isLoading) {
    return (
      <div className="space-y-6">
        <CardSkeleton count={3} />
        <TableSkeleton rows={4} columns={5} />
      </div>
    );
  }

  if (clientQuery.isError || !clientQuery.data) {
    return (
      <ErrorState
        error={clientQuery.error}
        title="No se pudo cargar el cliente"
        onRetry={() => void clientQuery.refetch()}
      />
    );
  }

  const client = clientQuery.data;
  const loans = loansQuery.data ?? [];
  const committedBalance = loans
    .filter((l) => l.status !== LoanStatus.Paid && l.status !== LoanStatus.WrittenOff)
    .reduce((sum, l) => sum + l.remainingBalance, 0);
  const availableCredit = Math.max(0, client.creditLimit - committedBalance);

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(client.id);
      toast.success('Cliente eliminado correctamente.');
      navigate('/clients', { replace: true });
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo eliminar el cliente.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Link to="/clients">
          <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />}>
            Volver a clientes
          </Button>
        </Link>
      </div>

      <PageHeader
        title={client.fullName}
        description={`Documento: ${client.documentNumber} · ID #${client.id}`}
        actions={
          <>
            <RequirePermission permission={SecurityPolicies.CanManageCredits}>
              <Link to={`/loans/new?clientId=${client.id}`}>
                <Button variant="secondary" leftIcon={<Plus className="h-4 w-4" />}>
                  Nuevo préstamo
                </Button>
              </Link>
              <Button
                variant="outline"
                onClick={() => setEditOpen(true)}
                leftIcon={<Pencil className="h-4 w-4" />}
              >
                Editar
              </Button>
            </RequirePermission>
            <RequirePermission permission={SecurityPolicies.AdminOnly}>
              <Button
                variant="danger"
                onClick={() => setDeleteOpen(true)}
                leftIcon={<Trash2 className="h-4 w-4" />}
              >
                Eliminar
              </Button>
            </RequirePermission>
          </>
        }
      />

      {/* Financial summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Ingresos mensuales</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(client.monthlyIncome)}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Límite de crédito</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(client.creditLimit)}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Saldo comprometido</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {formatCurrency(committedBalance)}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Crédito disponible</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatCurrency(availableCredit)}
          </p>
        </Card>
      </div>

      {/* Contact & profile info */}
      <Card>
        <CardHeader
          title="Información del cliente"
          action={
            <div className="flex items-center gap-2">
              <RiskLevelBadge level={client.riskLevel} />
              <Badge tone={client.active ? 'success' : 'neutral'}>
                {client.active ? 'Activo' : 'Inactivo'}
              </Badge>
            </div>
          }
        />
        <div className="grid gap-4 sm:grid-cols-3 text-sm">
          <div className="flex items-start gap-2.5">
            <Mail className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Correo electrónico</p>
              <p className="font-medium text-slate-900 dark:text-slate-100">{client.email}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Phone className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Teléfono</p>
              <p className="font-medium text-slate-900 dark:text-slate-100">{client.phone}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Dirección</p>
              <p className="font-medium text-slate-900 dark:text-slate-100">{client.address}</p>
            </div>
          </div>
        </div>
      </Card>

      {/* Related loans */}
      <Card padding={false} className="overflow-hidden">
        <div className="p-5 pb-3">
          <CardHeader
            title={`Préstamos del cliente (${loans.length})`}
            description="Consulta en tiempo real desde GET /api/loans/client/{clientId}"
            className="mb-0"
          />
        </div>

        {loansQuery.isLoading ? (
          <div className="p-5">
            <TableSkeleton rows={3} columns={6} />
          </div>
        ) : loansQuery.isError ? (
          <div className="p-5">
            <ErrorState error={loansQuery.error} onRetry={() => void loansQuery.refetch()} />
          </div>
        ) : loans.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<FileSpreadsheet className="h-6 w-6" />}
              title="Sin préstamos registrados"
              description="Este cliente aún no tiene préstamos asociados."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Número
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Capital
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Saldo Restante
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Plazo / Tasa
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Desembolso
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Estado
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Detalle
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loans.map((loan) => (
                  <tr key={loan.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white">
                      {loan.loanNumber}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatCurrency(loan.principalAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatCurrency(loan.remainingBalance)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {loan.termMonths} meses · {loan.interestRate}%
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {formatDate(loan.disbursementDate)}
                    </td>
                    <td className="px-4 py-3">
                      <LoanStatusBadge status={loan.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/loans/${loan.id}`}
                        className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                      >
                        Ver préstamo →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ClientFormModal open={editOpen} onClose={() => setEditOpen(false)} client={client} />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => void handleDelete()}
        isLoading={deleteMutation.isPending}
        title="Eliminar cliente"
        description={`¿Deseas eliminar definitivamente a ${client.fullName}?`}
        confirmLabel="Eliminar"
      />
    </div>
  );
}
