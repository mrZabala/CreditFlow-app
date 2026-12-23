import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/common/Button';

export function Pagination({
  pageNumber,
  pageSize,
  totalCount,
  totalPages,
  onPageChange,
  onPageSizeChange,
}: {
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextSize: number) => void;
}) {
  const safeTotalPages = Math.max(1, totalPages);
  const start = totalCount === 0 ? 0 : (pageNumber - 1) * pageSize + 1;
  const end = Math.min(pageNumber * pageSize, totalCount);

  return (
    <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
      <div className="text-slate-500 dark:text-slate-400 tabular-nums">
        Mostrando <span className="font-medium text-slate-800 dark:text-slate-200">{start}</span>–
        <span className="font-medium text-slate-800 dark:text-slate-200">{end}</span> de{' '}
        <span className="font-medium text-slate-800 dark:text-slate-200">{totalCount}</span> registros
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {onPageSizeChange && (
          <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Por página</span>
            <select
              aria-label="Registros por página"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {[10, 20, 50, 100].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            disabled={pageNumber <= 1}
            onClick={() => onPageChange(pageNumber - 1)}
            leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
          >
            Anterior
          </Button>
          <span className="px-2 text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
            Página {pageNumber} de {safeTotalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={pageNumber >= safeTotalPages}
            onClick={() => onPageChange(pageNumber + 1)}
            rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
          >
            Siguiente
          </Button>
        </div>
      </div>
    </div>
  );
}
