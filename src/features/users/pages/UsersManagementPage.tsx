import { useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Pencil,
  Plus,
  Search,
  Shield,
  Target,
  UserCog,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppRoles, formatRoleLabel, isAdminRole } from '@/config/permissions';
import { isApiError } from '@/lib/errorNormalizer';
import { formatCurrency, formatDate, formatNumber } from '@/utils/formatters';
import { useDebounce } from '@/hooks/useDebounce';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState, ErrorState, PageHeader, TableSkeleton } from '@/components/common/States';
import { Input, Select } from '@/components/forms/FormFields';
import { ConfirmDialog } from '@/components/modals/Modal';
import { Pagination } from '@/components/tables/Pagination';
import { useAuth } from '@/features/auth/AuthContext';
import { UserFormModal } from '@/features/users/components/UserFormModal';
import {
  CollectorGoalModal,
  type CollectorGoalTarget,
} from '@/features/teams/components/CollectorGoalModal';
import { useArchiveUser, useRestoreUser, useUsersPaged } from '@/features/users/hooks';
import type { ManagedUserDto } from '@/features/users/types';

export function UsersManagementPage() {
  const { user: currentUser } = useAuth();
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ManagedUserDto | null>(null);
  const [archivingUser, setArchivingUser] = useState<ManagedUserDto | null>(null);
  const [goalTarget, setGoalTarget] = useState<CollectorGoalTarget | null>(null);

  const debouncedSearch = useDebounce(search, 300);

  const query = useUsersPaged({
    pageNumber,
    pageSize,
    search: debouncedSearch || undefined,
    role: roleFilter || undefined,
    includeArchived,
  });

  const archiveMutation = useArchiveUser();
  const restoreMutation = useRestoreUser();

  const handleConfirmArchive = async () => {
    if (!archivingUser) return;
    try {
      await archiveMutation.mutateAsync(archivingUser.id);
      toast.success(`Usuario @${archivingUser.username} archivado correctamente.`);
      setArchivingUser(null);
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo archivar el usuario.');
    }
  };

  const handleRestore = async (target: ManagedUserDto) => {
    try {
      await restoreMutation.mutateAsync(target.id);
      toast.success(`Usuario @${target.username} restaurado.`);
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo restaurar el usuario.');
    }
  };

  const roleBadgeTone = (role: string) => {
    if (isAdminRole(role)) return 'purple';
    if (role === AppRoles.Supervisor) return 'info';
    return 'success';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gestión de Usuarios y Roles"
        description="Crear, editar, asignar roles operativos y administrar el acceso del equipo dentro de tu empresa."
        actions={
          <Button
            onClick={() => {
              setEditingUser(null);
              setModalOpen(true);
            }}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Nuevo usuario
          </Button>
        }
      />

      <Card>
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              aria-label="Buscar usuarios"
              placeholder="Buscar por nombre, usuario o correo..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageNumber(1);
              }}
              className="pl-9"
            />
          </div>

          <div className="md:col-span-3">
            <Select
              aria-label="Filtrar por rol"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPageNumber(1);
              }}
            >
              <option value="">Todos los roles</option>
              <option value={AppRoles.TenantAdmin}>Administrador (TenantAdmin)</option>
              <option value={AppRoles.Supervisor}>Supervisor</option>
              <option value={AppRoles.Collector}>Agente (Collector)</option>
            </Select>
          </div>

          <div className="flex items-center md:col-span-4">
            <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => {
                  setIncludeArchived(e.target.checked);
                  setPageNumber(1);
                }}
                className="h-4 w-4 rounded border-slate-300 text-[#002F6C] focus:ring-[#002F6C]"
              />
              Mostrar usuarios archivados
            </label>
          </div>
        </div>
      </Card>

      {query.isLoading ? (
        <TableSkeleton rows={6} columns={6} />
      ) : query.isError ? (
        <ErrorState
          error={query.error}
          title="No se pudo cargar el directorio de usuarios"
          onRetry={() => void query.refetch()}
        />
      ) : (query.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={<UserCog className="h-6 w-6" />}
          title="No se encontraron usuarios"
          description="Ajusta los filtros o crea el primer gestor/analista."
          action={
            <Button
              onClick={() => {
                setEditingUser(null);
                setModalOpen(true);
              }}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Nuevo usuario
            </Button>
          }
        />
      ) : (
        <Card padding={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Usuario / Equipo
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Rol
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Clientes (Atend. / Asig.)
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Recolectado vs Meta
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Estado
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {query.data?.items.map((item) => {
                  const isSelf = currentUser?.id === item.id;
                  const canManageTarget =
                    currentUser?.role !== AppRoles.Supervisor || !isAdminRole(item.role);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {item.fullName}{' '}
                          {isSelf && (
                            <span className="text-xs font-normal text-slate-400">(Tú)</span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">
                          @{item.username} · {item.email}
                        </p>
                        {item.teamName && (
                          <p className="mt-0.5 text-[11px] font-medium text-[#0098A6]">
                            Equipo: {item.teamName}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge tone={roleBadgeTone(item.role)}>
                          <Shield className="h-3 w-3" />
                          {formatRoleLabel(item.role)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {formatNumber(item.attendedAccountsCount ?? 0)} /{' '}
                          {formatNumber(item.assignedAccountsCount)}
                        </p>
                        {item.targetClientsCount ? (
                          <p className="text-[11px] text-slate-500">
                            Objetivo: {formatNumber(item.targetClientsCount)}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        {item.role === AppRoles.Collector ? (
                          <div>
                            <p className="font-bold text-[#0098A6]">
                              {formatCurrency(item.collectedAmount ?? 0)}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Meta: {formatCurrency(item.collectionGoalAmount ?? 0)}
                              {item.goalDueDate ? ` · Vence ${formatDate(item.goalDueDate)}` : ''}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {item.isArchived ? (
                          <Badge tone="neutral">Archivado</Badge>
                        ) : item.active ? (
                          <Badge tone="success">Activo</Badge>
                        ) : (
                          <Badge tone="warning">Inactivo</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          {!item.isArchived && item.role === AppRoles.Collector && (
                            <button
                              type="button"
                              onClick={() =>
                                setGoalTarget({
                                  userId: item.id,
                                  fullName: item.fullName,
                                  username: item.username,
                                  collectionGoalAmount: item.collectionGoalAmount,
                                  targetClientsCount: item.targetClientsCount,
                                  goalDueDate: item.goalDueDate,
                                  teamId: item.teamId,
                                })
                              }
                              aria-label={`Asignar meta a ${item.fullName}`}
                              title="Asignar meta de recolección y clientes"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-[#0098A6]/10 hover:text-[#0098A6] cursor-pointer"
                            >
                              <Target className="h-4 w-4" />
                            </button>
                          )}
                          {!item.isArchived && canManageTarget && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingUser(item);
                                setModalOpen(true);
                              }}
                              aria-label={`Editar ${item.fullName}`}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#002F6C] dark:hover:bg-slate-800 dark:hover:text-[#0098A6] cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          )}

                          {item.isArchived ? (
                            canManageTarget && (
                              <button
                                type="button"
                                onClick={() => void handleRestore(item)}
                                disabled={restoreMutation.isPending}
                                aria-label={`Restaurar ${item.fullName}`}
                                title="Restaurar usuario"
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/40 cursor-pointer"
                              >
                                <ArchiveRestore className="h-4 w-4" />
                              </button>
                            )
                          ) : (
                            !isSelf && canManageTarget && (
                              <button
                                type="button"
                                onClick={() => setArchivingUser(item)}
                                aria-label={`Archivar ${item.fullName}`}
                                title="Archivar usuario"
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-[#CE1126] dark:hover:bg-rose-950/40 cursor-pointer"
                              >
                                <Archive className="h-4 w-4" />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {query.data && (
            <Pagination
              pageNumber={query.data.pageNumber}
              pageSize={query.data.pageSize}
              totalCount={query.data.totalCount}
              totalPages={query.data.totalPages}
              onPageChange={setPageNumber}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPageNumber(1);
              }}
            />
          )}
        </Card>
      )}

      <UserFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        user={editingUser}
      />

      <CollectorGoalModal
        open={Boolean(goalTarget)}
        onClose={() => setGoalTarget(null)}
        target={goalTarget}
      />

      <ConfirmDialog
        open={Boolean(archivingUser)}
        onClose={() => setArchivingUser(null)}
        onConfirm={() => void handleConfirmArchive()}
        isLoading={archiveMutation.isPending}
        title="Archivar usuario"
        description={`¿Deseas archivar a ${archivingUser?.fullName ?? ''} (@${archivingUser?.username ?? ''})? Se revocarán sus sesiones y no podrá recibir nuevas carteras. Su historial de gestiones se conservará para auditoría.${
          (archivingUser?.assignedAccountsCount ?? 0) > 0
            ? ` Tiene actualmente ${archivingUser?.assignedAccountsCount} cuenta(s) asignada(s) que podrás reasignar desde Carteras.`
            : ''
        }`}
        confirmLabel="Archivar usuario"
      />
    </div>
  );
}
