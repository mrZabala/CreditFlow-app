import { clsx } from 'clsx';

export function CreditFlowMark({
  className = 'h-10 w-10',
  onDark = false,
}: {
  className?: string;
  onDark?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={clsx('shrink-0', className)}
      aria-hidden="true"
    >
      {/* Interlocking C upper arc — Azul Nacional (#002F6C) or bright blue on dark surfaces */}
      <path
        d="M17.5 34.5C12.5 29.5 12.5 21.5 17.5 16.5L23 11C28 6 36 6 41 11L42.5 12.5L36.5 18.5L35 17C33.2 15.2 30.2 15.2 28.4 17L24.5 20.9C22.7 22.7 22.7 25.7 24.5 27.5L17.5 34.5Z"
        fill={onDark ? '#60A5FA' : '#002F6C'}
      />
      {/* Diagonal upward-right arrow shaft & arrowhead — Azul Nacional */}
      <path
        d="M31.5 29.5L48.5 12.5L43 7.5L58.5 6L57 21.5L52 16.5L35 33.5L31.5 29.5Z"
        fill={onDark ? '#3B82F6' : '#002F6C'}
      />
      {/* Lower C sweep + middle F bar — Rojo Dominicano (#CE1126) */}
      <path
        d="M20 35.5C24.5 40 31.8 40 36.3 35.5L53.5 18.3V27.2L39.5 41.2C32.5 48.2 21.5 48.2 14.5 41.2C11.5 38.2 10.5 34.2 11.2 30.2C13.8 31.4 17.2 32.8 20 35.5Z"
        fill="#CE1126"
      />
      {/* Lower F stem + diagonal bar — Turquesa Caribe (#0098A6) */}
      <path
        d="M35.5 45.5L53.5 27.5V36.5L42.5 47.5V56.5L35.5 60.5V45.5Z"
        fill="#0098A6"
      />
    </svg>
  );
}

export function CreditFlowLogo({
  variant = 'full',
  onDark = false,
  className,
}: {
  variant?: 'full' | 'compact' | 'mark';
  onDark?: boolean;
  className?: string;
}) {
  if (variant === 'mark') {
    return <CreditFlowMark className={clsx('h-9 w-9', className)} onDark={onDark} />;
  }

  return (
    <div className={clsx('inline-flex items-center gap-3 select-none', className)}>
      <CreditFlowMark
        className={variant === 'full' ? 'h-10 w-10' : 'h-8 w-8'}
        onDark={onDark}
      />
      <div className="leading-tight">
        <div
          className={clsx(
            'font-extrabold tracking-tight',
            variant === 'full' ? 'text-[22px]' : 'text-[18px]',
          )}
          style={{ fontFamily: "'Manrope', 'Inter', sans-serif" }}
        >
          <span className={onDark ? 'text-white' : 'text-[#092B59] dark:text-white'}>Credit</span>
          <span className={onDark ? 'text-[#60A5FA]' : 'text-[#2583EB] dark:text-[#60A5FA]'}>
            Flow
          </span>
        </div>
        {variant === 'full' && (
          <p
            className={clsx(
              'text-[11px] font-medium tracking-wide',
              onDark ? 'text-blue-200/80' : 'text-slate-500 dark:text-slate-400',
            )}
          >
            Plataforma de Créditos &amp; CRM · RD
          </p>
        )}
      </div>
    </div>
  );
}
