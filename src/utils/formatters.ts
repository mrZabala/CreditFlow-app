const currencyFormatters = new Map<string, Intl.NumberFormat>();

function getCurrencyFormatter(currency: string): Intl.NumberFormat {
  const code = (currency || 'DOP').toUpperCase();
  let fmt = currencyFormatters.get(code);
  if (!fmt) {
    fmt = new Intl.NumberFormat('es-DO', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    currencyFormatters.set(code, fmt);
  }
  return fmt;
}

const numberFormatter = new Intl.NumberFormat('es-DO', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatCurrency(
  value: number | null | undefined,
  currency: string = 'DOP',
): string {
  const numeric = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return getCurrencyFormatter(currency).format(numeric);
}

export function formatNumber(value: number | null | undefined): string {
  const numeric = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return numberFormatter.format(numeric);
}

export function formatPercent(value: number | null | undefined, decimals = 2): string {
  const numeric = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return `${numeric.toFixed(decimals)}%`;
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('es-DO', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(date);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('es-DO', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function toDateInputValue(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addMonthsToDateInput(dateInput: string, months: number): string {
  const [yearStr, monthStr, dayStr] = dateInput.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!year || !month || !day) return toDateInputValue();
  const date = new Date(year, month - 1 + months, day);
  return toDateInputValue(date);
}

export function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `pay-${crypto.randomUUID()}`;
  }
  return `pay-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}
