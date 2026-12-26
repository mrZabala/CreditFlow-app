import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, CreditCard, GitBranch, MessageSquare, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { bpoApi } from '@/features/bpo/api';
import {
  useBanks,
  useCardCatalog,
  useContactTemplates,
  useDispositions,
} from '@/features/bpo/hooks';
import { ContactTemplateChannel, DispositionScope } from '@/types/enums';
import { formatCurrency } from '@/utils/formatters';

type SettingsTab = 'banks' | 'cards' | 'dispositions' | 'templates';

export function SettingsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<SettingsTab>('banks');

  const { data: banks = [] } = useBanks();
  const { data: cards = [] } = useCardCatalog();
  const { data: dispTree = [] } = useDispositions();
  const { data: templates = [] } = useContactTemplates();

  // Bank form
  const [bankCode, setBankCode] = useState('');
  const [bankName, setBankName] = useState('');
  const createBank = useMutation({
    mutationFn: () =>
      bpoApi.createBank({
        code: bankCode,
        name: bankName,
        defaultCurrency: 'DOP',
        active: true,
      }),
    onSuccess: () => {
      toast.success('Banco creado.');
      qc.invalidateQueries({ queryKey: ['bpo', 'banks'] });
      setBankCode('');
      setBankName('');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  // Card form
  const [cardBankId, setCardBankId] = useState('');
  const [cardCode, setCardCode] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardMaxLimit, setCardMaxLimit] = useState('150000');
  const createCard = useMutation({
    mutationFn: () =>
      bpoApi.createCardCatalog({
        bankId: Number(cardBankId),
        code: cardCode,
        name: cardName,
        network: 'Visa',
        currency: 'DOP',
        minLimit: 20000,
        maxLimit: Number(cardMaxLimit) || 150000,
        annualFee: 1500,
        interestRate: 58,
        active: true,
      }),
    onSuccess: () => {
      toast.success('Tarjeta agregada al catálogo.');
      qc.invalidateQueries({ queryKey: ['bpo', 'card-catalog'] });
      setCardCode('');
      setCardName('');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  // Template form
  const [tplCode, setTplCode] = useState('');
  const [tplName, setTplName] = useState('');
  const [tplChannel, setTplChannel] = useState<ContactTemplateChannel>(ContactTemplateChannel.WhatsApp);
  const [tplBody, setTplBody] = useState('');
  const createTemplate = useMutation({
    mutationFn: () =>
      bpoApi.createContactTemplate({
        code: tplCode,
        name: tplName,
        channel: tplChannel,
        scope: DispositionScope.Collection,
        body: tplBody,
        active: true,
      }),
    onSuccess: () => {
      toast.success('Plantilla guardada.');
      qc.invalidateQueries({ queryKey: ['bpo', 'contact-templates'] });
      setTplCode('');
      setTplName('');
      setTplBody('');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Configuración BPO</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Bancos y carteras, catálogo de tarjetas de crédito, árbol de tipificaciones y plantillas de contacto.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { key: 'banks' as const, label: 'Bancos / Carteras', icon: Building2 },
          { key: 'cards' as const, label: 'Catálogo de Tarjetas', icon: CreditCard },
          { key: 'dispositions' as const, label: 'Tipificaciones', icon: GitBranch },
          { key: 'templates' as const, label: 'Plantillas WhatsApp / Correo', icon: MessageSquare },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer ${
                tab === item.key
                  ? 'bg-[#2583EB] text-white'
                  : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'banks' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <input
              value={bankCode}
              onChange={(e) => setBankCode(e.target.value)}
              placeholder="Código (ej. BHD)"
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
            <input
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="Nombre del Banco"
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
            <button
              type="button"
              disabled={!bankCode || !bankName || createBank.isPending}
              onClick={() => createBank.mutate()}
              className="inline-flex items-center gap-1 rounded-xl bg-[#2583EB] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Agregar Banco
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {banks.map((b) => (
              <div key={b.id} className="flex items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{b.name}</p>
                  <p className="text-xs text-slate-400">Código: {b.code} · Moneda: {b.defaultCurrency}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await bpoApi.deleteBank(b.id);
                    qc.invalidateQueries({ queryKey: ['bpo', 'banks'] });
                  }}
                  className="rounded-lg p-2 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'cards' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:grid-cols-5">
            <select
              value={cardBankId}
              onChange={(e) => setCardBankId(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              <option value="">Banco...</option>
              {banks.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <input value={cardCode} onChange={(e) => setCardCode(e.target.value)} placeholder="Código" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white" />
            <input value={cardName} onChange={(e) => setCardName(e.target.value)} placeholder="Nombre de Tarjeta" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white" />
            <input type="number" value={cardMaxLimit} onChange={(e) => setCardMaxLimit(e.target.value)} placeholder="Límite Máx." className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white" />
            <button
              type="button"
              disabled={!cardBankId || !cardCode || !cardName || createCard.isPending}
              onClick={() => createCard.mutate()}
              className="rounded-xl bg-[#2583EB] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
            >
              Agregar Tarjeta
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {cards.map((c) => (
              <div key={c.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{c.name}</p>
                    <p className="text-xs text-slate-400">{c.bankName} · {c.network} ({c.code})</p>
                  </div>
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-400">
                    Hasta {formatCurrency(c.maxLimit, c.currency)}
                  </span>
                </div>
                {c.requirements && <p className="text-xs text-slate-400"><strong>Requisitos:</strong> {c.requirements}</p>}
                {c.benefits && <p className="text-xs text-slate-300"><strong>Beneficios:</strong> {c.benefits}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'dispositions' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {dispTree.map((cat) => (
            <div key={cat.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                <h3 className="font-bold text-slate-900 dark:text-white">{cat.name}</h3>
                <span className="font-mono text-xs text-slate-400">{cat.code}</span>
              </div>
              <ul className="space-y-2">
                {cat.dispositions.map((d) => (
                  <li key={d.id} className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs">
                    <div>
                      <p className="font-semibold text-slate-200">{d.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {d.isEffectiveContact ? 'Contacto efectivo' : 'No efectivo'}
                        {d.requiresCallbackDate ? ' · Exige callback' : ''}
                        {d.requiresPromiseAmountAndDate ? ' · Exige promesa' : ''}
                      </p>
                    </div>
                    <span className="font-mono text-[10px] text-slate-400">{d.code}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {tab === 'templates' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input value={tplCode} onChange={(e) => setTplCode(e.target.value)} placeholder="Código" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white" />
              <input value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="Nombre de plantilla" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white" />
              <select value={tplChannel} onChange={(e) => setTplChannel(Number(e.target.value) as ContactTemplateChannel)} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white">
                <option value={ContactTemplateChannel.WhatsApp}>WhatsApp</option>
                <option value={ContactTemplateChannel.Email}>Correo</option>
                <option value={ContactTemplateChannel.Sms}>SMS</option>
              </select>
            </div>
            <textarea rows={2} value={tplBody} onChange={(e) => setTplBody(e.target.value)} placeholder="Mensaje con variables {{cliente}}, {{cuenta}}, {{saldo}}..." className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm text-slate-900 dark:text-white" />
            <button type="button" disabled={!tplCode || !tplName || !tplBody || createTemplate.isPending} onClick={() => createTemplate.mutate()} className="rounded-xl bg-[#2583EB] px-4 py-2 text-sm font-semibold text-white cursor-pointer">
              Guardar Plantilla
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {templates.map((t) => (
              <div key={t.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-slate-900 dark:text-white">{t.name}</p>
                  <span className="rounded bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold text-blue-400">
                    {t.channel === ContactTemplateChannel.WhatsApp ? 'WhatsApp' : t.channel === ContactTemplateChannel.Email ? 'Correo' : 'SMS'}
                  </span>
                </div>
                <p className="text-xs text-slate-300 whitespace-pre-wrap">{t.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
