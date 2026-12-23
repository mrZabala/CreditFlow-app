import { useMemo, useState } from 'react';
import { Package, Pencil, Plus, Power, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { SecurityPolicies } from '@/config/permissions';
import { isApiError } from '@/lib/errorNormalizer';
import { formatDate, formatPercent } from '@/utils/formatters';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState, ErrorState, PageHeader, TableSkeleton } from '@/components/common/States';
import { Input } from '@/components/forms/FormFields';
import { ConfirmDialog } from '@/components/modals/Modal';
import { Pagination } from '@/components/tables/Pagination';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { LoanProductModal } from '@/features/loan-products/components/LoanProductModal';
import {
  useDeleteLoanProduct,
  useLoanProducts,
  useUpdateLoanProduct,
} from '@/features/loan-products/hooks';
import type { LoanProductDto } from '@/features/loan-products/types';

export function LoanProductsPage() {
  const [onlyActive, setOnlyActive] = useState(false);
  const [search, setSearch] = useState('');
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LoanProductDto | null>(null);
  const [deleting, setDeleting] = useState<LoanProductDto | null>(null);

  const query = useLoanProducts(onlyActive);
  const updateMutation = useUpdateLoanProduct();
  const deleteMutation = useDeleteLoanProduct();

  const filtered = useMemo(() => {
    const list = query.data ?? [];
    if (!search.trim()) return list;
    const term = search.trim().toLowerCase();
    return list.filter((item) => item.name.toLowerCase().includes(term));
  }, [query.data, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = useMemo(() => {
    const start = (pageNumber - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, pageNumber, pageSize]);

  const handleToggleActive = async (product: LoanProductDto) => {
    try {
      await updateMutation.mutateAsync({
        id: product.id,
        payload: {
          name: product.name,
          defaultInterestRate: product.defaultInterestRate,
          lateFeeRate: product.lateFeeRate,
          minTermMonths: product.minTermMonths,
          maxTermMonths: product.maxTermMonths,
          active: !product.active,
        },
      });
      toast.success(
        `Producto "${product.name}" ${!product.active ? 'activado' : 'desactivado'}.`,
      );
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo cambiar el estado del producto.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteMutation.mutateAsync(deleting.id);
      toast.success(`Producto "${deleting.name}" eliminado.`);
      setDeleting(null);
    } catch (error) {
      toast.error(isApiError(error) ? error.message : 'No se pudo eliminar el producto.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Productos Crediticios"
        description="Catálogo de productos financieros, tasas de interés, mora y rangos de plazo."
        actions={
          <RequirePermission permission={SecurityPolicies.AdminOnly}>
            <Button
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Nuevo producto
            </Button>
          </RequirePermission>
        }
      />

      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              aria-label="Buscar productos"
              placeholder="Buscar producto por nombre..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageNumber(1);
              }}
              className="pl-9"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyActive}
              onChange={(e) => {
                setOnlyActive(e.target.checked);
                setPageNumber(1);
              }}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Mostrar solo activos
          </label>
        </div>
      </Card>

      {query.isLoading ? (
        <TableSkeleton rows={5} columns={6} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="No hay productos crediticios"
          description="No se encontraron productos que coincidan con el filtro seleccionado."
        />
      ) : (
        <Card padding={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Producto
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Tasa Interés
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Tasa Mora
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Plazo (meses)
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Estado
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Creado
                  </th>
                  <RequirePermission permission={SecurityPolicies.AdminOnly}>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                      Acciones
                    </th>
                  </RequirePermission>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginated.map((product) => (
                  <tr key={product.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-white">
                      {product.name}
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium tabular-nums">
                      {formatPercent(product.defaultInterestRate)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium tabular-nums text-amber-600 dark:text-amber-400">
                      {formatPercent(product.lateFeeRate)}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300 tabular-nums">
                      {product.minTermMonths} – {product.maxTermMonths} meses
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={product.active ? 'success' : 'neutral'}>
                        {product.active ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-slate-500 dark:text-slate-400">
                      {formatDate(product.creationDate)}
                    </td>
                    <RequirePermission permission={SecurityPolicies.AdminOnly}>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => void handleToggleActive(product)}
                            disabled={updateMutation.isPending}
                            title={product.active ? 'Desactivar' : 'Activar'}
                            aria-label={
                              product.active
                                ? `Desactivar ${product.name}`
                                : `Activar ${product.name}`
                            }
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-600 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Power className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(product);
                              setModalOpen(true);
                            }}
                            aria-label={`Editar ${product.name}`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-600 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(product)}
                            aria-label={`Eliminar ${product.name}`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </RequirePermission>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            pageNumber={pageNumber}
            pageSize={pageSize}
            totalCount={filtered.length}
            totalPages={totalPages}
            onPageChange={setPageNumber}
            onPageSizeChange={(next) => {
              setPageSize(next);
              setPageNumber(1);
            }}
          />
        </Card>
      )}

      <LoanProductModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        product={editing}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => void handleConfirmDelete()}
        isLoading={deleteMutation.isPending}
        title="Eliminar producto crediticio"
        description={`¿Confirmas eliminar el producto "${deleting?.name ?? ''}"? Esta acción realizará un borrado lógico en el servidor.`}
        confirmLabel="Eliminar producto"
      />
    </div>
  );
}
