import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Eye, FileUp, FolderKanban, Search, Split } from 'lucide-react';
import { SecurityPolicies } from '@/config/permissions';
import {
  PORTFOLIO_COLLECTION_TYPE_LABELS,
  PORTFOLIO_COLLECTION_TYPE_OPTIONS,
} from '@/types/enums';
import { formatCurrency, formatDate, formatNumber } from '@/utils/formatters';
import { useDebounce } from '@/hooks/useDebounce';
import { Badge, PortfolioBatchStatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState, ErrorState, PageHeader, TableSkeleton } from '@/components/common/States';
import { Input, Select } from '@/components/forms/FormFields';
import { Pagination } from '@/components/tables/Pagination';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { AssignPortfolioModal } from '@/features/portfolios/components/AssignPortfolioModal';
import { ImportPortfolioModal } from '@/features/portfolios/components/ImportPortfolioModal';
import { usePortfolioBatchesPaged } from '@/features/portfolios/hooks';
import type { PortfolioBatchDto } from '@/features/portfolios/types';

export function PortfoliosListPage() {
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [importOpen, setImportOpen] = useState(false);
  const [assigningBatch, setAssigningBatch] = useState<PortfolioBatchDto | null>(null);

  const debouncedSearch = useDebounce(search, 300);

  const query = usePortfolioBatchesPaged({
    pageNumber,
    pageSize,
    search: debouncedSearch || undefined,
  });

  const filteredItems = useMemo(() => {
    const items = query.data?.items ?? [];
    if (!typeFilter) return items;
    return items.filter((b) => b.collectionType === Number(typeFilter));
  }, [query.data?.items, typeFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Carteras de Cobro e Importación Masiva"
        description="Carga archivos de cualquier banco o entidad (CSV, Excel, TXT, PDF), contabiliza registros y divídelos entre gestores."
        actions={
          <RequirePermission permission={SecurityPolicies.CanManagePortfolios}>
            <Button onClick={() => setImportOpen(true)} leftIcon={<FileUp className="h-4 w-4" />}>
              Importar cartera
            </Button>
          </RequirePermission>
        }
      />

      <Card>
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-7">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              aria-label="Buscar carteras"
              placeholder="Buscar por nombre de cartera, código o banco cedente..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageNumber(1);
              }}
              className="pl-10"
            />
          </div>

          <div className="md:col-span-5">
            <Select
              aria-label="Filtrar por tipo de cartera"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="">Todos los tipos de cobro</option>
              {PORTFOLIO_COLLECTION_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      {query.isLoading ? (
        <TableSkeleton rows={5} columns={6} />
      ) : query.isError ? (
        <ErrorState
          error={query.error}
          title="No se pudieron cargar las carteras"
          onRetry={() => void query.refetch()}
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-6 w-6" />}
          title="No hay carteras importadas"
          description="Sube el primer archivo CSV, Excel, TXT o PDF de cualquier entidad para contabilizar registros y asignarlos a tus gestores."
          action={
            <RequirePermission permission={SecurityPolicies.CanManagePortfolios}>
              <Button onClick={() => setImportOpen(true)} leftIcon={<FileUp className="h-4 w-4" />}>
                Importar cartera
              </Button>
            </RequirePermission>
          }
        />
      ) : (
        <Card padding={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Cartera / Entidad
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Tipo / Archivo
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Conteo Data
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Deuda / Recuperado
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
                {filteredItems.map((batch) => (
                  <tr key={batch.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3.5">
                      <Link
                        to={`/portfolios/${batch.id}`}
                        className="font-semibold text-[#092B59] hover:text-[#2583EB] dark:text-white dark:hover:text-[#60A5FA]"
                      >
                        {batch.name}
                      </Link>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                        <Building2 className="h-3.5 w-3.5" />
                        <span>{batch.sourceEntity}</span> ·{' '}
                        <span className="font-mono">{batch.batchCode}</span>
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone="info">
                        {PORTFOLIO_COLLECTION_TYPE_LABELS[batch.collectionType]}
                      </Badge>
                      <p className="mt-1 text-xs text-slate-500">
                        {batch.fileName} ({batch.fileType.toUpperCase()}) ·{' '}
                        {formatDate(batch.creationDate)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {formatNumber(batch.assignedRecords)} / {formatNumber(batch.validRecords)}{' '}
                        asignadas
                      </p>
                      {batch.unassignedRecords > 0 && (
                        <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                          {formatNumber(batch.unassignedRecords)} sin asignar
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      <p className="font-semibold">
                        {formatCurrency(batch.totalDebtAmount, batch.currency)}
                      </p>
                      <p className="text-xs text-[#2583EB]">
                        Rec.: {formatCurrency(batch.recoveredAmount, batch.currency)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <PortfolioBatchStatusBadge status={batch.status} />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          to={`/portfolios/${batch.id}`}
                          aria-label={`Ver cuentas de ${batch.name}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-[#EAF3FC] hover:text-[#092B59] dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>

                        <RequirePermission permission={SecurityPolicies.CanManagePortfolios}>
                          <button
                            type="button"
                            onClick={() => setAssigningBatch(batch)}
                            aria-label={`Asignar cartera ${batch.name}`}
                            title="Dividir y asignar en partes iguales"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-[#EAF3FC] hover:text-[#2583EB] cursor-pointer"
                          >
                            <Split className="h-4 w-4" />
                          </button>
                        </RequirePermission>
                      </div>
                    </td>
                  </tr>
                ))}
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

      <ImportPortfolioModal open={importOpen} onClose={() => setImportOpen(false)} />

      <AssignPortfolioModal
        open={Boolean(assigningBatch)}
        onClose={() => setAssigningBatch(null)}
        batch={assigningBatch}
      />
    </div>
  );
}
