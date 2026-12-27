import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Command, Search, User, X } from 'lucide-react';
import { apiClient } from '@/lib/axios';

export interface CommandNavItem {
  to: string;
  label: string;
  pillar: string;
  description?: string;
}

interface ClientSearchHit {
  id: number;
  fullName: string;
  documentNumber: string;
  phone?: string | null;
}

export function CommandPalette({
  open,
  onClose,
  navItems,
  canSearchClients,
}: {
  open: boolean;
  onClose: () => void;
  navItems: CommandNavItem[];
  canSearchClients: boolean;
}) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [clients, setClients] = useState<ClientSearchHit[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setQuery('');
      setClients([]);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !canSearchClients || query.trim().length < 2) {
      setClients([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await apiClient.get<{ items?: ClientSearchHit[] }>('/clients/paged', {
          params: { pageNumber: 1, pageSize: 6, search: query.trim() },
        });
        setClients(res.data?.items ?? []);
      } catch {
        setClients([]);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => window.clearTimeout(timer);
  }, [open, query, canSearchClients]);

  const filteredNav = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return navItems.slice(0, 8);
    return navItems.filter(
      (i) => i.label.toLowerCase().includes(q) || i.pillar.toLowerCase().includes(q),
    );
  }, [navItems, query]);

  if (!open) return null;

  const go = (path: string) => {
    onClose();
    navigate(path);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-slate-950/60 backdrop-blur-sm px-4 pt-[12vh]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-2xl dark:border-slate-700/80 dark:bg-slate-900/95"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && filteredNav[0]) go(filteredNav[0].to);
            }}
            placeholder="Ir a un módulo o buscar cliente por nombre / cédula..."
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          {filteredNav.length > 0 && (
            <div>
              <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Módulos y Accesos Rápidos
              </p>
              <div className="space-y-0.5">
                {filteredNav.map((item) => (
                  <button
                    key={item.to}
                    type="button"
                    onClick={() => go(item.to)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">{item.label}</p>
                      <p className="text-[11px] text-slate-400">{item.pillar}</p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {canSearchClients && query.trim().length >= 2 && (
            <div>
              <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Clientes / Deudores {loading ? '(buscando...)' : ''}
              </p>
              {clients.length === 0 && !loading ? (
                <p className="px-3 py-2 text-xs text-slate-400">Sin coincidencias.</p>
              ) : (
                <div className="space-y-0.5">
                  {clients.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => go(`/clients/${c.id}`)}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <User className="h-4 w-4 text-[#2583EB]" />
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">{c.fullName}</p>
                          <p className="text-[11px] text-slate-400">
                            {c.documentNumber} {c.phone ? `· ${c.phone}` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-[#2583EB]">Ficha 360° →</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-2 text-[11px] text-slate-400 dark:border-slate-800">
          <span className="inline-flex items-center gap-1">
            <Command className="h-3 w-3" /> Paleta Rápida CreditFlow
          </span>
          <span>ESC para cerrar · Enter para abrir</span>
        </div>
      </div>
    </div>
  );
}
