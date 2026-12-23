import { useEffect, useState } from 'react';
import { RefreshCw, ServerCog } from 'lucide-react';
import { onServiceUnavailable } from '@/lib/axios';
import { Button } from '@/components/common/Button';
import { CreditFlowLogo } from '@/components/common/CreditFlowLogo';

export function MaintenanceOverlay() {
  const [unavailable, setUnavailable] = useState(false);
  const [countdown, setCountdown] = useState(15);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    return onServiceUnavailable(() => {
      setUnavailable(true);
      setCountdown(15);
    });
  }, []);

  const checkHealth = async () => {
    setChecking(true);
    try {
      const res = await fetch('/health', { cache: 'no-store' });
      if (res.ok) {
        setUnavailable(false);
        window.location.reload();
        return;
      }
    } catch {
      // Still unavailable
    } finally {
      setChecking(false);
      setCountdown(15);
    }
  };

  useEffect(() => {
    if (!unavailable) return;
    const id = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          void checkHealth();
          return 15;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [unavailable]);

  if (!unavailable) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-gradient-to-br from-[#092B59] via-[#072247] to-[#0B1120] p-6"
    >
      <div className="w-full max-w-lg rounded-3xl bg-white p-8 text-center shadow-2xl dark:bg-slate-900 space-y-5">
        <div className="flex justify-center">
          <CreditFlowLogo variant="compact" />
        </div>

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3FC] text-[#092B59] dark:bg-[#2583EB]/20 dark:text-[#60A5FA]">
          <ServerCog className="h-7 w-7 animate-pulse" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#EAF3FC] px-3 py-1 text-xs font-bold text-[#092B59] dark:bg-[#2583EB]/20 dark:text-[#60A5FA]">
            Mantenimiento / Actualización en curso
          </span>
          <h1 className="text-2xl font-extrabold text-[#092B59] dark:text-white">
            Estamos trabajando en nuestros servidores
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            En este momento estamos aplicando mejoras y sincronizando los servicios de CreditFlow.
            Por favor danos unos minutos; tus datos están completamente seguros y el acceso volverá
            en breve.
          </p>
        </div>

        <div className="flex flex-col items-center gap-3 pt-1">
          <Button
            size="lg"
            onClick={() => void checkHealth()}
            isLoading={checking}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            Reintentar ahora
          </Button>
          <p className="text-xs text-slate-400">
            Verificando conexión automáticamente en <strong>{countdown}s</strong>…
          </p>
        </div>
      </div>
    </div>
  );
}
