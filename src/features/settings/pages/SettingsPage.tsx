import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, CreditCard, GitBranch, MessageSquare, Plus, Save, Sliders, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/axios';
import { bpoApi } from '@/features/bpo/api';
import {
  useBanks,
  useCardCatalog,
  useContactTemplates,
  useDispositions,
} from '@/features/bpo/hooks';
import { ContactTemplateChannel, DispositionScope } from '@/types/enums';
import { formatCurrency } from '@/utils/formatters';

type SettingsTab = 'banks' | 'cards' | 'dispositions' | 'templates' | 'system';

interface SystemSettingItem {
  id: number;
  key: string;
  value: string;
  description: string;
  dataType: string;
}

export function SettingsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<SettingsTab>('banks');

  const { data: banks = [] } = useBanks();
  const { data: cards = [] } = useCardCatalog();
  const { data: dispTree = [] } = useDispositions();
  const { data: templates = [] } = useContactTemplates();

  const { data: sysSettings = [] } = useQuery<SystemSettingItem[]>({
    queryKey: ['system-settings'],
    queryFn: () => apiClient.get<SystemSettingItem[]>('/system-settings').then((r) => r.data),
    enabled: tab === 'system',
  });
  const [settingDrafts, setSettingDrafts] = useState<Record<string, string>>({});

  // Bank form
  const [bankCode, setBankCode] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankCurrency, setBankCurrency] = useState('DOP');
  const createBank = useMutation({
    mutationFn: () =>
      bpoApi.createBank({
        code: bankCode.trim(),
        name: bankName.trim(),
        defaultCurrency: bankCurrency,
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

  // Card form (full configurable fields)
  const [cardBankId, setCardBankId] = useState('');
  const [cardCode, setCardCode] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardNetwork, setCardNetwork] = useState('Visa');
  const [cardCurrency, setCardCurrency] = useState('DOP');
  const [cardMinLimit, setCardMinLimit] = useState('20000');
  const [cardMaxLimit, setCardMaxLimit] = useState('150000');
  const [cardAnnualFee, setCardAnnualFee] = useState('1500');
  const [cardInterestRate, setCardInterestRate] = useState('58');
  const createCard = useMutation({
    mutationFn: () =>
      bpoApi.createCardCatalog({
        bankId: Number(cardBankId),
        code: cardCode.trim(),
        name: cardName.trim(),
        network: cardNetwork,
        currency: cardCurrency,
        minLimit: Number(cardMinLimit) || 0,
        maxLimit: Number(cardMaxLimit) || 150000,
        annualFee: Number(cardAnnualFee) || 0,
        interestRate: Number(cardInterestRate) || 0,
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

  // Dispositions CRUD
  const [catCode, setCatCode] = useState('');
  const [catName, setCatName] = useState('');
  const [catScope, setCatScope] = useState<DispositionScope>(DispositionScope.Collection);
  const createDispCat = useMutation({
    mutationFn: () =>
      bpoApi.createDispositionCategory({
        code: catCode.trim().toUpperCase(),
        name: catName.trim(),
        scope: catScope,
        sortOrder: dispTree.length + 1,
      }),
    onSuccess: () => {
      toast.success('Categoría de tipificación creada.');
      qc.invalidateQueries({ queryKey: ['bpo', 'dispositions'] });
      setCatCode('');
      setCatName('');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const [dispCatId, setDispCatId] = useState('');
  const [dispCode, setDispCode] = useState('');
  const [dispName, setDispName] = useState('');
  const [dispEffective, setDispEffective] = useState(true);
  const [dispCallback, setDispCallback] = useState(false);
  const [dispPromise, setDispPromise] = useState(false);
  const createDisp = useMutation({
    mutationFn: () =>
      bpoApi.createDisposition({
        categoryId: Number(dispCatId),
        code: dispCode.trim().toUpperCase(),
        name: dispName.trim(),
        isEffectiveContact: dispEffective,
        requiresCallbackDate: dispCallback,
        requiresPromiseAmountAndDate: dispPromise,
        sortOrder: 1,
      }),
    onSuccess: () => {
      toast.success('Tipificación creada.');
      qc.invalidateQueries({ queryKey: ['bpo', 'dispositions'] });
      setDispCode('');
      setDispName('');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  // Template form (with scope & subject)
  const [tplCode, setTplCode] = useState('');
  const [tplName, setTplName] = useState('');
  const [tplChannel, setTplChannel] = useState<ContactTemplateChannel>(ContactTemplateChannel.WhatsApp);
  const [tplScope, setTplScope] = useState<DispositionScope>(DispositionScope.Collection);
  const [tplSubject, setTplSubject] = useState('');
  const [tplBody, setTplBody] = useState('');
  const createTemplate = useMutation({
    mutationFn: () =>
      bpoApi.createContactTemplate({
        code: tplCode.trim(),
        name: tplName.trim(),
        channel: tplChannel,
        scope: tplScope,
        subject: tplSubject.trim() || undefined,
        body: tplBody.trim(),
        active: true,
      }),
    onSuccess: () => {
      toast.success('Plantilla guardada.');
      qc.invalidateQueries({ queryKey: ['bpo', 'contact-templates'] });
      setTplCode('');
      setTplName('');
      setTplSubject('');
      setTplBody('');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateSettingMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      apiClient.put(`/system-settings/${encodeURIComponent(key)}`, { value }),
    onSuccess: () => {
      toast.success('Parámetro actualizado.');
      qc.invalidateQueries({ queryKey: ['system-settings'] });
    },
    onError: (err: Error) => toast.error(err.message || 'No se pudo actualizar el parámetro.'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Configuración BPO & Sistema</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Bancos, catálogo de tarjetas, árbol de tipificaciones, plantillas de contacto y parámetros globales del tenant.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { key: 'banks' as const, label: 'Bancos / Carteras', icon: Building2 },
          { key: 'cards' as const, label: 'Catálogo de Tarjetas', icon: CreditCard },
          { key: 'dispositions' as const, label: 'Tipificaciones', icon: GitBranch },
          { key: 'templates' as const, label: 'Plantillas WhatsApp / Correo', icon: MessageSquare },
          { key: 'system' as const, label: 'Parámetros del Sistema', icon: Sliders },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                tab === item.key
                  ? 'bg-[#2583EB] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {item.label}
            </button>
          );
        })}
      </div>

      {/* BANKS */}
      {tab === 'banks' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-4">
            <input value={bankCode} onChange={(e) => setBankCode(e.target.value)} placeholder="Código (ej. BPD)" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <input value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="Nombre del Banco" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <select value={bankCurrency} onChange={(e) => setBankCurrency(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white">
              <option value="DOP">DOP</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </select>
            <button type="button" disabled={!bankCode || !bankName || createBank.isPending} onClick={() => createBank.mutate()} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2583EB] px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50">
              <Plus className="h-3.5 w-3.5" /> Agregar Banco
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {banks.map((b) => (
              <div key={b.id} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{b.name}</p>
                  <p className="text-xs text-slate-400">{b.code} · {b.defaultCurrency}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm(`¿Eliminar banco "${b.name}"?`)) return;
                    try {
                      await bpoApi.deleteBank(b.id);
                      toast.success('Banco eliminado.');
                      qc.invalidateQueries({ queryKey: ['bpo', 'banks'] });
                    } catch (err: any) {
                      toast.error(err?.message || 'No se pudo eliminar el banco.');
                    }
                  }}
                  className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CARDS */}
      {tab === 'cards' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-4">
            <select value={cardBankId} onChange={(e) => setCardBankId(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white">
              <option value="">Selecciona Banco...</option>
              {banks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <input value={cardCode} onChange={(e) => setCardCode(e.target.value)} placeholder="Código (ej. VISA-GOLD)" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <input value={cardName} onChange={(e) => setCardName(e.target.value)} placeholder="Nombre Tarjeta" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <select value={cardNetwork} onChange={(e) => setCardNetwork(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white">
              <option value="Visa">Visa</option>
              <option value="Mastercard">Mastercard</option>
              <option value="American Express">American Express</option>
            </select>
            <select value={cardCurrency} onChange={(e) => setCardCurrency(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white">
              <option value="DOP">DOP</option>
              <option value="USD">USD</option>
            </select>
            <input type="number" value={cardMinLimit} onChange={(e) => setCardMinLimit(e.target.value)} placeholder="Límite Mínimo" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <input type="number" value={cardMaxLimit} onChange={(e) => setCardMaxLimit(e.target.value)} placeholder="Límite Máximo" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <input type="number" value={cardAnnualFee} onChange={(e) => setCardAnnualFee(e.target.value)} placeholder="Cuota Anual" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <input type="number" step="0.1" value={cardInterestRate} onChange={(e) => setCardInterestRate(e.target.value)} placeholder="Tasa Anual (%)" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <button type="button" disabled={!cardBankId || !cardCode || !cardName || createCard.isPending} onClick={() => createCard.mutate()} className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2583EB] px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50">
              <Plus className="h-3.5 w-3.5" /> Agregar al Catálogo
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {cards.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{c.name}</p>
                  <p className="text-xs text-slate-400">
                    {c.bankName} · {c.network} · {formatCurrency(c.minLimit, c.currency)} - {formatCurrency(c.maxLimit, c.currency)} · Tasa {c.interestRate}%
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm(`¿Eliminar tarjeta "${c.name}"?`)) return;
                    try {
                      await bpoApi.deleteCardCatalog(c.id);
                      toast.success('Tarjeta eliminada.');
                      qc.invalidateQueries({ queryKey: ['bpo', 'card-catalog'] });
                    } catch (err: any) {
                      toast.error(err?.message || 'Error al eliminar tarjeta.');
                    }
                  }}
                  className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* DISPOSITIONS FULL CRUD */}
      {tab === 'dispositions' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-4">
            <input value={catCode} onChange={(e) => setCatCode(e.target.value)} placeholder="Código Categoría (ej. CONTACTO)" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <input value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="Nombre Categoría" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <select value={catScope} onChange={(e) => setCatScope(Number(e.target.value) as DispositionScope)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white">
              <option value={DispositionScope.Collection}>Cobranzas</option>
              <option value={DispositionScope.CardSales}>Venta Tarjetas</option>
            </select>
            <button type="button" disabled={!catCode || !catName || createDispCat.isPending} onClick={() => createDispCat.mutate()} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2583EB] px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50">
              <Plus className="h-3.5 w-3.5" /> Nueva Categoría
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-4">
            <select value={dispCatId} onChange={(e) => setDispCatId(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white">
              <option value="">Categoría padre...</option>
              {dispTree.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
            </select>
            <input value={dispCode} onChange={(e) => setDispCode(e.target.value)} placeholder="Código Tipificación" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <input value={dispName} onChange={(e) => setDispName(e.target.value)} placeholder="Nombre Tipificación" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <button type="button" disabled={!dispCatId || !dispCode || !dispName || createDisp.isPending} onClick={() => createDisp.mutate()} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50">
              <Plus className="h-3.5 w-3.5" /> Agregar Tipificación
            </button>
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={dispEffective} onChange={(e) => setDispEffective(e.target.checked)} /> Contacto efectivo
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={dispCallback} onChange={(e) => setDispCallback(e.target.checked)} /> Requiere callback
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={dispPromise} onChange={(e) => setDispPromise(e.target.checked)} /> Requiere promesa de pago
            </label>
          </div>

          <div className="space-y-3">
            {dispTree.map((cat) => (
              <div key={cat.id} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {cat.name} <span className="font-mono text-xs text-slate-400">({cat.code})</span>
                </h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {cat.dispositions.map((d) => (
                    <span key={d.id} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
                      <span>{d.name}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(`¿Eliminar tipificación "${d.name}"?`)) return;
                          try {
                            await bpoApi.deleteDisposition(d.id);
                            toast.success('Tipificación eliminada.');
                            qc.invalidateQueries({ queryKey: ['bpo', 'dispositions'] });
                          } catch (err: any) {
                            toast.error(err?.message || 'No se pudo eliminar.');
                          }
                        }}
                        className="text-rose-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TEMPLATES */}
      {tab === 'templates' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-4">
            <input value={tplCode} onChange={(e) => setTplCode(e.target.value)} placeholder="Código" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <input value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="Nombre plantilla" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <select value={tplChannel} onChange={(e) => setTplChannel(Number(e.target.value) as ContactTemplateChannel)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white">
              <option value={ContactTemplateChannel.WhatsApp}>WhatsApp</option>
              <option value={ContactTemplateChannel.Email}>Email</option>
              <option value={ContactTemplateChannel.Sms}>SMS</option>
            </select>
            <select value={tplScope} onChange={(e) => setTplScope(Number(e.target.value) as DispositionScope)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white">
              <option value={DispositionScope.Collection}>Cobranzas</option>
              <option value={DispositionScope.CardSales}>Venta Tarjetas</option>
            </select>
            <input value={tplSubject} onChange={(e) => setTplSubject(e.target.value)} placeholder="Asunto (opcional / Email)" className="sm:col-span-4 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <textarea rows={3} value={tplBody} onChange={(e) => setTplBody(e.target.value)} placeholder="Mensaje (usa {{DebtorName}}, {{Balance}}, {{PortalUrl}})" className="sm:col-span-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <button type="button" disabled={!tplCode || !tplName || !tplBody || createTemplate.isPending} onClick={() => createTemplate.mutate()} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2583EB] px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50">
              <Plus className="h-3.5 w-3.5" /> Guardar Plantilla
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {templates.map((t) => (
              <div key={t.id} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{t.name}</p>
                    <p className="text-xs text-slate-400">{t.code}{t.subject ? ` · ${t.subject}` : ''}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(`¿Eliminar plantilla "${t.name}"?`)) return;
                      try {
                        await bpoApi.deleteContactTemplate(t.id);
                        toast.success('Plantilla eliminada.');
                        qc.invalidateQueries({ queryKey: ['bpo', 'contact-templates'] });
                      } catch (err: any) {
                        toast.error(err?.message || 'Error al eliminar.');
                      }
                    }}
                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-xs text-slate-600 dark:text-slate-300">{t.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SYSTEM SETTINGS */}
      {tab === 'system' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Parámetros Operativos del Tenant</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configura zona horaria (ej. America/Santo_Domingo), moneda por defecto (DOP/USD), descuentos máximos y días de gracia.
          </p>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {sysSettings.map((s) => {
              const draftVal = settingDrafts[s.key] ?? s.value;
              return (
                <div key={s.key} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-mono text-xs font-bold text-slate-900 dark:text-white">{s.key}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{s.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      value={draftVal}
                      onChange={(e) => setSettingDrafts((prev) => ({ ...prev, [s.key]: e.target.value }))}
                      className="w-52 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <button
                      type="button"
                      disabled={updateSettingMutation.isPending}
                      onClick={() => updateSettingMutation.mutate({ key: s.key, value: draftVal })}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#2583EB] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" /> Guardar
                    </button>
                  </div>
                </div>
              );
            })}
            {sysSettings.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-400">No hay parámetros de sistema configurados para este tenant.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
