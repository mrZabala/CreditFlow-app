import type { ReactNode } from 'react';
import { clsx } from 'clsx';
import {
  COLLECTION_OUTCOME_LABELS,
  CollectionOutcome,
  INSTALLMENT_STATUS_LABELS,
  InstallmentStatus,
  LOAN_STATUS_LABELS,
  LoanStatus,
  PORTFOLIO_ACCOUNT_STATUS_LABELS,
  PORTFOLIO_BATCH_STATUS_LABELS,
  PortfolioAccountStatus,
  PortfolioBatchStatus,
  RISK_LEVEL_LABELS,
  RiskLevel,
} from '@/types/enums';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'purple';

const toneClasses: Record<BadgeTone, string> = {
  neutral:
    'bg-slate-100 text-slate-700 ring-slate-200/70 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
  success:
    'bg-emerald-50 text-emerald-700 ring-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
  warning:
    'bg-amber-50 text-amber-800 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
  danger:
    'bg-rose-50 text-[#CE1126] ring-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30',
  info: 'bg-[#EAF3FC] text-[#124A91] ring-[#2583EB]/20 dark:bg-[#2583EB]/15 dark:text-[#60A5FA] dark:ring-[#2583EB]/30',
  purple:
    'bg-indigo-50 text-indigo-700 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap',
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function RiskLevelBadge({ level }: { level: RiskLevel }) {
  const toneMap: Record<RiskLevel, BadgeTone> = {
    [RiskLevel.Low]: 'success',
    [RiskLevel.Medium]: 'warning',
    [RiskLevel.High]: 'danger',
    [RiskLevel.Blocked]: 'neutral',
  };
  return <Badge tone={toneMap[level] ?? 'neutral'}>{RISK_LEVEL_LABELS[level] ?? `Riesgo ${level}`}</Badge>;
}

export function LoanStatusBadge({ status }: { status: LoanStatus }) {
  const toneMap: Record<LoanStatus, BadgeTone> = {
    [LoanStatus.Requested]: 'neutral',
    [LoanStatus.Approved]: 'info',
    [LoanStatus.Current]: 'success',
    [LoanStatus.Overdue]: 'danger',
    [LoanStatus.Paid]: 'purple',
    [LoanStatus.WrittenOff]: 'warning',
    [LoanStatus.Rejected]: 'danger',
  };
  return <Badge tone={toneMap[status] ?? 'neutral'}>{LOAN_STATUS_LABELS[status] ?? `Estado ${status}`}</Badge>;
}

export function InstallmentStatusBadge({ status }: { status: InstallmentStatus }) {
  const toneMap: Record<InstallmentStatus, BadgeTone> = {
    [InstallmentStatus.Pending]: 'info',
    [InstallmentStatus.PartiallyPaid]: 'warning',
    [InstallmentStatus.Paid]: 'success',
    [InstallmentStatus.Overdue]: 'danger',
  };
  return (
    <Badge tone={toneMap[status] ?? 'neutral'}>
      {INSTALLMENT_STATUS_LABELS[status] ?? `Cuota ${status}`}
    </Badge>
  );
}

export function CollectionOutcomeBadge({ outcome }: { outcome: CollectionOutcome }) {
  const toneMap: Record<CollectionOutcome, BadgeTone> = {
    [CollectionOutcome.PromiseToPay]: 'info',
    [CollectionOutcome.NoContact]: 'neutral',
    [CollectionOutcome.RefusalToPay]: 'danger',
    [CollectionOutcome.Restructuring]: 'purple',
  };
  return (
    <Badge tone={toneMap[outcome] ?? 'neutral'}>
      {COLLECTION_OUTCOME_LABELS[outcome] ?? `Resultado ${outcome}`}
    </Badge>
  );
}

export function PortfolioBatchStatusBadge({ status }: { status: PortfolioBatchStatus }) {
  const toneMap: Record<PortfolioBatchStatus, BadgeTone> = {
    [PortfolioBatchStatus.PendingAssignment]: 'warning',
    [PortfolioBatchStatus.Assigned]: 'info',
    [PortfolioBatchStatus.InProgress]: 'purple',
    [PortfolioBatchStatus.Completed]: 'success',
    [PortfolioBatchStatus.Archived]: 'neutral',
  };
  return (
    <Badge tone={toneMap[status] ?? 'neutral'}>
      {PORTFOLIO_BATCH_STATUS_LABELS[status] ?? `Estado ${status}`}
    </Badge>
  );
}

export function PortfolioAccountStatusBadge({ status }: { status: PortfolioAccountStatus }) {
  const toneMap: Record<PortfolioAccountStatus, BadgeTone> = {
    [PortfolioAccountStatus.Pending]: 'warning',
    [PortfolioAccountStatus.Contacted]: 'info',
    [PortfolioAccountStatus.PromiseToPay]: 'purple',
    [PortfolioAccountStatus.PaymentAgreement]: 'info',
    [PortfolioAccountStatus.Paid]: 'success',
    [PortfolioAccountStatus.Unreachable]: 'neutral',
    [PortfolioAccountStatus.LegalEscalation]: 'danger',
    [PortfolioAccountStatus.Returned]: 'neutral',
    [PortfolioAccountStatus.RefusedToPay]: 'danger',
  };
  return (
    <Badge tone={toneMap[status] ?? 'neutral'}>
      {PORTFOLIO_ACCOUNT_STATUS_LABELS[status] ?? `Estado ${status}`}
    </Badge>
  );
}
