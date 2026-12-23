import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownWideNarrow,
  ArrowUpWideNarrow,
  Eye,
  FileSpreadsheet,
  Plus,
  Search,
} from 'lucide-react';
import { SecurityPolicies } from '@/config/permissions';
import { LOAN_STATUS_OPTIONS, LoanStatus } from '@/types/enums';
import { formatCurrency, formatDate, formatPercent } from '@/utils/formatters';
import { useDebounce } from '@/hooks/useDebounce';
import { LoanStatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState, ErrorState, PageHeader, TableSkeleton } from '@/components/common/States';
import { Input, Select } from '@/components/forms/FormFields';
import { Pagination } from '@/components/tables/Pagination';
import { RequirePermission } from '@/features/auth/components/RequirePermission';
import { useClientsList } from '@/features/clients/hooks';
import { useLoanProducts } from '@/features/loan-products/hooks';
import { useLoansPaged } from '@/features/loans/hooks';

export function LoansListPage() {
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [clientIdFilter, setClientIdFilter] = useState<string>('');
  const [productFilter, setProductFilter] = useState<string>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortDescending, setSortDescending] = useState(true);

  const debouncedSearch = useDebounce(search, 300);

  const clientsQuery = useClientsList();
  const productsQuery = useLoanProducts(false);

  const loansQuery = useLoansPaged({
    pageNumber,
    pageSize,
    search: debouncedSearch || undefined,
    status: statusFilter ? (Number(statusFilter) as LoanStatus) : undefined,
    clientId: clientIdFilter ? Number(clientIdFilter) : undefined,
    sortDescending,
  });

  const clientMap = useMemo(() => {
    const map = new Map<number, string>();
    (clientsQuery.data ?? []).forEach((c) => map.set(c.id, c.fullName));
    return map;
  }, [clientsQuery.data]);

  const productMap = useMemo(() => {
    const map = new Map<number, string>();
    (productsQuery.data ?? []).forEach((p) => map.set(p.id, p.name));
    return map;
  }, [productsQuery.data]);

  const displayedItems = useMemo(() => {
    const items = loansQuery.data?.items ?? [];
    return items.filter((loan) => {
      if (productFilter && loan.loanProductId !== Number(productFilter)) return false;
      const loanDate = loan.disbursementDate.slice(0, 10);
      if (dateFrom && loanDate < dateFrom) return false;
      if (dateTo && loanDate > dateTo) return false;
      return true;
    });
  }, [loansQuery.data?.items, productFilter, dateFrom, dateTo]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Préstamos"
        description="Originación, seguimiento de saldos, cronogramas y estados de cartera."
        actions={
          <RequirePermission permission={SecurityPolicies.CanManageCredits}>
            <Link to="/loans/new">
              <Button leftIcon={<Plus className="h-4 w-4" />}>Nuevo préstamo</Button>
            </Link>
          </RequirePermission>
        }
      />

      <Card>
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              aria-label="Buscar por número de préstamo"
              placeholder="Buscar PREST-..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageNumber(1);
              }}
              className="pl-9"
            />
          </div>

          <div className="md:col-span-2">
            <Select
              aria-label="Filtrar por estado"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPageNumber(1);
              }}
            >
              <option value="">Todos los estados</option>
              {LOAN_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              aria-label="Filtrar por cliente"
              value={clientIdFilter}
              onChange={(e) => {
                setClientIdFilter(e.target.value);
                setPageNumber(1);
              }}
            >
              <option value="">Todos los clientes</option>
              {(clientsQuery.data ?? []).map((client) => (
                <option key={client.id} value={client.id}>
                  {client.fullName}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              aria-label="Filtrar por producto"
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
            >
              <option value="">Todos los productos</option>
              {(productsQuery.data ?? []).map((prod) => (
                <option key={prod.id} value={prod.id}>
                  {prod.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-1">
            <Input
              type="date"
              aria-label="Desde"
              title="Desembolso desde"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>

          <div className="md:col-span-1">
            <Input
              type="date"
              aria-label="Hasta"
              title="Desembolso hasta"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>

          <div className="md:col-span-1">
            <Button
              variant="outline"
              className="w-full"
              title="Ordenar por fecha de desembolso"
              onClick={() => setSortDescending((v) => !v)}
            >
              {sortDescending ? (
                <ArrowDownWideNarrow className="h-4 w-4" />
              ) : (
                <ArrowUpWideNarrow className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </Card>

      {loansQuery.isLoading ? (
        <TableSkeleton rows={6} columns={7} />
      ) : loansQuery.isError ? (
        <ErrorState error={loansQuery.error} onRetry={() => void loansQuery.refetch()} />
      ) : displayedItems.length === 0 ? (
        <EmptyState
          icon={<FileSpreadsheet className="h-6 w-6" />}
          title="No se encontraron préstamos"
          description="Modifica los filtros o crea un nuevo préstamo."
          action={
            <RequirePermission permission={SecurityPolicies.CanManageCredits}>
              <Link to="/loans/new">
                <Button leftIcon={<Plus className="h-4 w-4" />}>Crear préstamo</Button>
              </Link>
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
                    Préstamo
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Cliente / Producto
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Capital
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Total / Saldo
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Condiciones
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
                {displayedItems.map((loan) => (
                  <tr key={loan.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3.5">
                      <Link
                        to={`/loans/${loan.id}`}
                        className="font-mono font-semibold text-slate-900 hover:text-emerald-600 dark:text-white dark:hover:text-emerald-400"
                      >
                        {loan.loanNumber}
                      </Link>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {formatDate(loan.disbursementDate)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Link
                        to={`/clients/${loan.clientId}`}
                        className="font-medium text-slate-900 hover:underline dark:text-slate-100"
                      >
                        {clientMap.get(loan.clientId) ?? `Cliente #${loan.clientId}`}
                      </Link>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {productMap.get(loan.loanProductId) ?? `Producto #${loan.loanProductId}`}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium tabular-nums">
                      {formatCurrency(loan.principalAmount)}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(loan.remainingBalance)}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Total: {formatCurrency(loan.totalAmount)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      {loan.termMonths} meses · {formatPercent(loan.interestRate)}
                    </td>
                    <td className="px-4 py-3.5">
                      <LoanStatusBadge status={loan.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        to={`/loans/${loan.id}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/15"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Ver detalle
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {loansQuery.data && (
            <Pagination
              pageNumber={loansQuery.data.pageNumber}
              pageSize={loansQuery.data.pageSize}
              totalCount={loansQuery.data.totalCount}
              totalPages={loansQuery.data.totalPages}
              onPageChange={setPageNumber}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPageNumber(1);
              }}
            />
          )}
        </Card>
      )}
    </div>
  );
}
