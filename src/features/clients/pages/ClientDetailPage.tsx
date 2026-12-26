import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertOctagon,
  ArrowLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  DollarSign,
  Eye,
  Lock,
  MessageCircle,
  Phone,
  PhoneCall,
  Plus,
  Search,
  Send,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { bpoApi } from '@/features/bpo/api';
import { useClient360, useClientInteractions, useDispositions } from '@/features/bpo/hooks';
import type { ClientInteractionGridItemDto, ClientPhoneDto } from '@/features/bpo/types';
import {
  CARD_LEAD_STAGE_LABELS,
  COLLECTION_CHANNEL_LABELS,
  CollectionChannel,
  CollectionOutcome,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  PHONE_STATUS_LABELS,
  PHONE_TYPE_LABELS,
  PhoneStatus,
  PhoneType,
  PORTFOLIO_ACCOUNT_STATUS_LABELS,
  PortfolioAccountStatus,
} from '@/types/enums';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/formatters';

function getCountdownLabel(isoDate?: string | null): string {
  if (!isoDate) return '';
  const diffMs = new Date(isoDate).getTime() - Date.now();
  const diffHours = Math.round(diffMs / 3_600_000);
  if (diffHours < 0) return `Vencida hace ${Math.abs(Math.floor(diffHours / 24))}d ${Math.abs(diffHours % 24)}h`;
  if (diffHours < 24) return `Vence en ${diffHours}h`;
  return `Faltan ${Math.floor(diffHours / 24)}d ${diffHours % 24}h`;
}

function phoneStatusBadgeClass(status?: PhoneStatus | null): string {
  switch (status) {
    case PhoneStatus.ActiveValidated:
      return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
    case PhoneStatus.NoAnswerVoicemail:
      return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
    case PhoneStatus.WrongNumber:
      return 'bg-orange-500/15 text-orange-400 border-orange-500/30';
    case PhoneStatus.OutOfServiceBlocked:
      return 'bg-rose-500/15 text-rose-400 border-rose-500/30';
    default:
      return 'bg-slate-800 text-slate-400 border-slate-700';
  }
}

export function ClientDetailPage() {
  const { id } = useParams();
  const clientId = Number(id);
  const qc = useQueryClient();

  const { data: client, isLoading } = useClient360(clientId);
  const { data: dispositionTree = [] } = useDispositions();

  // Active selected bank account
  const [selectedAccountId, setSelectedAccountId] = useState<number>(0);
  useEffect(() => {
    if (client && client.accounts.length > 0 && !client.accounts.some((a) => a.id === selectedAccountId)) {
      const firstAcc = client.accounts[0];
      if (firstAcc) setSelectedAccountId(firstAcc.id);
    }
  }, [client, selectedAccountId]);

  const activeAccount = client?.accounts.find((a) => a.id === selectedAccountId) ?? client?.accounts[0] ?? null;

  // Inline workstation mode: Action vs Report Payment
  const [formTab, setFormTab] = useState<'action' | 'payment'>('action');

  // Inline Add Phone panel (no cramped modal!)
  const [showAddPhone, setShowAddPhone] = useState(false);
  const [newPhone, setNewPhone] = useState('');
  const [newPhoneType, setNewPhoneType] = useState<PhoneType>(PhoneType.Mobile);
  const [newPhoneRel, setNewPhoneRel] = useState('');
  const [newPhoneNotes, setNewPhoneNotes] = useState('');

  // Inline quick-edit relationship/notes on a phone
  const [editingPhoneId, setEditingPhoneId] = useState<number | null>(null);
  const [editPhoneRel, setEditPhoneRel] = useState('');
  const [editPhoneNotes, setEditPhoneNotes] = useState('');

  // Inline Action Form State
  const [actionChannel, setActionChannel] = useState<CollectionChannel>(CollectionChannel.Call);
  const [actionPhoneUsed, setActionPhoneUsed] = useState('');
  const [actionPhoneStatus, setActionPhoneStatus] = useState<PhoneStatus | undefined>(undefined);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | ''>('');
  const [actionDispId, setActionDispId] = useState<number | ''>('');
  const [actionStatus, setActionStatus] = useState<PortfolioAccountStatus>(PortfolioAccountStatus.Contacted);
  const [actionCallback, setActionCallback] = useState('');
  const [actionPromiseDate, setActionPromiseDate] = useState('');
  const [actionPromiseAmount, setActionPromiseAmount] = useState('');
  const [actionNotes, setActionNotes] = useState('');

  // Inline Payment Form State
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>(PaymentMethod.Transfer);
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payEvidenceName, setPayEvidenceName] = useState('');
  const [payEvidenceType, setPayEvidenceType] = useState('');
  const [payEvidenceBase64, setPayEvidenceBase64] = useState('');

  // Interactions DataGrid State
  const [intPage, setIntPage] = useState(1);
  const [intChannel, setIntChannel] = useState<CollectionChannel | ''>('');
  const [intDispId, setIntDispId] = useState<number | ''>('');
  const [intSearch, setIntSearch] = useState('');
  const [intSortBy, setIntSortBy] = useState<'date' | 'amount' | 'callback'>('date');
  const [selectedInteraction, setSelectedInteraction] = useState<ClientInteractionGridItemDto | null>(null);

  useEffect(() => {
    if (client && !actionPhoneUsed) {
      const best = client.phones[0];
      if (best) {
        setActionPhoneUsed(best.phoneNumber);
        setActionPhoneStatus(best.status);
      } else if (client.phone) {
        setActionPhoneUsed(client.phone);
      }
    }
  }, [client, actionPhoneUsed]);

  useEffect(() => {
    if (activeAccount) setActionStatus(activeAccount.status);
  }, [activeAccount?.id]);

  const { data: interactionsPage, isFetching: intFetching } = useClientInteractions(clientId, {
    pageNumber: intPage,
    pageSize: 15,
    channel: intChannel === '' ? undefined : intChannel,
    dispositionId: intDispId === '' ? undefined : intDispId,
    search: intSearch || undefined,
    sortBy: intSortBy,
    sortDesc: true,
  });

  const allDispositions = dispositionTree.flatMap((c) => c.dispositions);
  const filteredDispositions =
    selectedCategoryId === ''
      ? allDispositions
      : dispositionTree.find((c) => c.id === selectedCategoryId)?.dispositions ?? [];
  const selectedDisposition = allDispositions.find((d) => d.id === Number(actionDispId));

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['bpo', 'client-360', clientId] });
    qc.invalidateQueries({ queryKey: ['bpo', 'client-interactions', clientId] });
    qc.invalidateQueries({ queryKey: ['bpo', 'my-day'] });
    qc.invalidateQueries({ queryKey: ['bpo', 'escalations'] });
    qc.invalidateQueries({ queryKey: ['bpo', 'reported-payments'] });
  };

  const phoneStatusMutation = useMutation({
    mutationFn: ({
      phoneId,
      status,
      relationship,
      notes,
      recordAttempt = true,
    }: {
      phoneId: number;
      status: PhoneStatus;
      relationship?: string;
      notes?: string;
      recordAttempt?: boolean;
    }) => bpoApi.updateClientPhoneStatus(clientId, phoneId, { status, relationship, notes, recordAttempt }),
    onSuccess: (updated) => {
      toast.success(`Teléfono ${updated.phoneNumber}: ${PHONE_STATUS_LABELS[updated.status]}`);
      if (actionPhoneUsed === updated.phoneNumber) setActionPhoneStatus(updated.status);
      setEditingPhoneId(null);
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message || 'No se pudo actualizar el teléfono.'),
  });

  const addPhoneMutation = useMutation({
    mutationFn: () =>
      bpoApi.addClientPhone(clientId, {
        phoneNumber: newPhone.trim(),
        type: newPhoneType,
        status: PhoneStatus.ActiveValidated,
        relationship: newPhoneRel.trim() || undefined,
        notes: newPhoneNotes.trim() || undefined,
        isWhatsAppEnabled: newPhoneType === PhoneType.Mobile,
      }),
    onSuccess: (created) => {
      toast.success(`Teléfono ${created.phoneNumber} agregado.`);
      setActionPhoneUsed(created.phoneNumber);
      setActionPhoneStatus(created.status);
      setShowAddPhone(false);
      setNewPhone('');
      setNewPhoneRel('');
      setNewPhoneNotes('');
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message || 'No se pudo agregar el teléfono.'),
  });

  const crossSellMutation = useMutation({
    mutationFn: () => bpoApi.createCrossSellLead(clientId, client?.preapprovedCardCatalogId ?? undefined),
    onSuccess: () => {
      toast.success('Oportunidad creada en el Pipeline de Tarjetas.');
      qc.invalidateQueries({ queryKey: ['bpo', 'card-leads'] });
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message || 'No se pudo crear la oportunidad.'),
  });

  const logActionMutation = useMutation({
    mutationFn: () =>
      bpoApi.logAccountAction(activeAccount!.id, {
        channel: actionChannel,
        outcome:
          actionStatus === PortfolioAccountStatus.PromiseToPay
            ? CollectionOutcome.PromiseToPay
            : actionStatus === PortfolioAccountStatus.RefusedToPay
              ? CollectionOutcome.RefusalToPay
              : CollectionOutcome.NoContact,
        newStatus: actionStatus,
        phoneUsed: actionPhoneUsed || undefined,
        phoneStatusAtAction: actionPhoneStatus,
        dispositionCategoryId: selectedDisposition?.categoryId ?? (selectedCategoryId === '' ? undefined : selectedCategoryId),
        dispositionId: selectedDisposition?.id,
        callbackScheduledAt: actionCallback ? new Date(actionCallback).toISOString() : undefined,
        promiseDate: actionPromiseDate ? new Date(actionPromiseDate).toISOString() : undefined,
        promisedAmount: actionPromiseAmount ? Number(actionPromiseAmount) : undefined,
        notes: actionNotes.trim(),
      }),
    onSuccess: () => {
      toast.success('Gestión registrada y auditoría actualizada.');
      setActionNotes('');
      setActionCallback('');
      setActionPromiseDate('');
      setActionPromiseAmount('');
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message || 'No se pudo registrar la gestión.'),
  });

  const reportPaymentMutation = useMutation({
    mutationFn: () =>
      bpoApi.reportAccountPayment(activeAccount!.id, {
        amount: Number(payAmount),
        paymentMethod: payMethod,
        paymentDate: payDate ? new Date(payDate).toISOString() : undefined,
        referenceNumber: payRef.trim() || undefined,
        evidenceFileName: payEvidenceName || undefined,
        evidenceContentType: payEvidenceType || undefined,
        evidenceDataBase64: payEvidenceBase64 || undefined,
        notes: payNotes.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Pago registrado en estado REPORTADO (pendiente de conciliación por Supervisor).');
      setPayAmount('');
      setPayRef('');
      setPayNotes('');
      setPayEvidenceName('');
      setPayEvidenceType('');
      setPayEvidenceBase64('');
      setFormTab('action');
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message || 'No se pudo reportar el pago.'),
  });

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copiado: ${text}`);
  };

  const handleEvidenceUpload = (file: File | null) => {
    if (!file) return;
    if (file.size > 4_500_000) {
      toast.error('El comprobante no debe superar 4.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const base64 = result.includes(',') ? (result.split(',')[1] ?? '') : result;
      setPayEvidenceName(file.name);
      setPayEvidenceType(file.type || 'application/octet-stream');
      setPayEvidenceBase64(base64);
    };
    reader.readAsDataURL(file);
  };

  if (isLoading) {
    return <div className="p-10 text-center text-sm text-slate-400">Cargando estación 360° del deudor...</div>;
  }

  if (!client) {
    return <div className="p-10 text-center text-sm text-rose-400">Cliente no encontrado o fuera de tu asignación.</div>;
  }

  const isPaid = activeAccount?.status === PortfolioAccountStatus.Paid;
  const isReturned = activeAccount?.status === PortfolioAccountStatus.Returned;
  const isRefused = activeAccount?.status === PortfolioAccountStatus.RefusedToPay;
  const isPromise = activeAccount?.status === PortfolioAccountStatus.PromiseToPay;
  const isLocked = isPaid || isReturned;
  const initials = client.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const totalIntPages = Math.max(1, Math.ceil((interactionsPage?.totalCount ?? 0) / 15));

  return (
    <div className="space-y-5">
      {/* A. ENCABEZADO 360° DEL DEUDOR */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-lg">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-start gap-4">
            <Link
              to="/clients"
              className="mt-1 rounded-xl border border-slate-800 bg-slate-950 p-2 text-slate-400 hover:border-slate-700 hover:text-white"
              title="Volver a Clientes"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            {client.photoUrl ? (
              <img
                src={client.photoUrl}
                alt={client.fullName}
                className="h-14 w-14 rounded-2xl object-cover ring-2 ring-[#2583EB]/40"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2583EB] to-[#092B59] text-lg font-bold text-white ring-2 ring-[#2583EB]/30">
                {initials || 'CF'}
              </div>
            )}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-white sm:text-2xl">{client.fullName}</h1>
                {activeAccount && (
                  <span className="rounded-full border border-[#2583EB]/40 bg-[#2583EB]/15 px-3 py-0.5 text-xs font-bold text-[#60A5FA]">
                    {PORTFOLIO_ACCOUNT_STATUS_LABELS[activeAccount.status]}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                <button
                  type="button"
                  onClick={() => copyText(client.documentNumber, 'Cédula')}
                  className="inline-flex items-center gap-1.5 font-mono text-slate-200 hover:text-[#60A5FA] cursor-pointer"
                >
                  <span>Cédula: {client.documentNumber}</span>
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <span>Correo: {client.email}</span>
                {activeAccount && (
                  <span>
                    Banco: <strong className="text-slate-200">{activeAccount.sourceEntity}</strong> · Producto:{' '}
                    <strong className="text-slate-200">{activeAccount.productName ?? 'Bancario'}</strong>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5">
              <p className="text-[11px] text-slate-400">Saldo en Mora</p>
              <p className="text-base font-bold text-white">
                {formatCurrency(activeAccount?.remainingBalance ?? client.totalDebt, activeAccount?.currency)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5">
              <p className="text-[11px] text-slate-400">Días de Mora</p>
              <p className={`text-base font-bold ${(activeAccount?.daysPastDue ?? 0) >= 60 ? 'text-rose-400' : 'text-amber-400'}`}>
                {activeAccount?.daysPastDue ?? 0} días
              </p>
            </div>
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5">
              <p className="text-[11px] text-emerald-400">Conciliado Real</p>
              <p className="text-base font-bold text-emerald-300">{formatCurrency(client.totalReconciledPaid)}</p>
            </div>
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5">
              <p className="text-[11px] text-amber-400">Reportado Pend.</p>
              <p className="text-base font-bold text-amber-300">{formatCurrency(client.totalReportedPending)}</p>
            </div>
          </div>
        </div>

        {/* Selector de cuenta si el deudor tiene varias cuentas */}
        {client.accounts.length > 1 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
            <span className="text-xs font-semibold text-slate-400">Cuentas del deudor:</span>
            {client.accounts.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => setSelectedAccountId(acc.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  acc.id === activeAccount?.id
                    ? 'border-[#2583EB] bg-[#2583EB]/20 text-white'
                    : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                }`}
              >
                {acc.externalAccountNumber} · {acc.sourceEntity} ({formatCurrency(acc.remainingBalance, acc.currency)})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* BANNERS DINÁMICOS SEGÚN ESTADO DEL CASO */}
      {isPromise && activeAccount?.nextPromiseDate && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-purple-500/40 bg-purple-500/10 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <CalendarClock className="h-5 w-5 text-purple-400 shrink-0" />
            <div>
              <p className="text-sm font-bold text-purple-200">
                Promesa de Pago Vigente — {formatCurrency(activeAccount.nextPromiseAmount ?? 0, activeAccount.currency)} para el {formatDate(activeAccount.nextPromiseDate)}
              </p>
              <p className="text-xs text-purple-300/80">
                Cuenta regresiva: <strong>{getCountdownLabel(activeAccount.nextPromiseDate)}</strong>. Puedes dar seguimiento o reportar el pago cuando el cliente envíe comprobante.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFormTab('payment')}
            className="rounded-xl bg-purple-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-purple-500 cursor-pointer"
          >
            Reportar Pago Ahora
          </button>
        </div>
      )}

      {isPaid && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
            <div>
              <p className="text-sm font-bold text-emerald-300">Cuenta Saldada / Pago Validado (Modo Solo Lectura Cobranza)</p>
              <p className="text-xs text-emerald-200/80">
                No se permiten nuevas promesas de cobranza salvo reapertura por Supervisor. Ideal para ofrecer Cross-Sell de Tarjeta.
              </p>
            </div>
          </div>
          {client.hasPreapprovedCard && (
            <button
              type="button"
              onClick={() => crossSellMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
            >
              <CreditCard className="h-4 w-4" /> Ofrecer Tarjeta Preaprobada
            </button>
          )}
        </div>
      )}

      {isReturned && (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-5 py-3.5">
          <Lock className="h-5 w-5 text-amber-400 shrink-0" />
          <div>
            <p className="text-sm font-bold text-amber-200">Caso DEVUELTO al Banco — Gestión Congelada</p>
            <p className="text-xs text-amber-200/80">
              Este caso está disponible solo para consulta histórica. Únicamente un Supervisor puede reactivarlo o reasignarlo.
            </p>
          </div>
        </div>
      )}

      {isRefused && (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-500/50 bg-rose-500/10 px-5 py-3.5">
          <AlertOctagon className="h-5 w-5 text-rose-400 shrink-0" />
          <div>
            <p className="text-sm font-bold text-rose-300">ALERTA: Cliente en NEGADO A PAGO (Escalado a Supervisor)</p>
            <p className="text-xs text-rose-200/90">
              Motivo registrado: <strong>{activeAccount?.refusalReason ?? 'Sin detalle'}</strong>
            </p>
          </div>
        </div>
      )}

      {/* BANNER CROSS-SELL INTELIGENTE */}
      {client.hasPreapprovedCard && !isPaid && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-3">
          <div className="flex items-center gap-3">
            <Sparkles className="h-5 w-5 text-emerald-400 shrink-0" />
            <p className="text-xs sm:text-sm text-emerald-200">
              <strong>Cross-Sell Preaprobado:</strong> {client.preapprovedCardName ?? 'Tarjeta de Crédito'} hasta{' '}
              <strong>{formatCurrency(client.preapprovedLimit ?? 0)}</strong>.
            </p>
          </div>
          <button
            type="button"
            disabled={crossSellMutation.isPending}
            onClick={() => crossSellMutation.mutate()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
          >
            <CreditCard className="h-3.5 w-3.5" /> Crear Oportunidad en Pipeline
          </button>
        </div>
      )}

      {/* B & C. ESTACIÓN PRINCIPAL 12 COLUMNAS: TELÉFONOS (4) + GESTIÓN/TIPIFICACIÓN/PAGO INLINE (8) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* B. PANEL DE TELÉFONOS */}
        <div className="xl:col-span-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <Phone className="h-4 w-4 text-[#2583EB]" /> Teléfonos ({client.phones.length})
            </h2>
            <button
              type="button"
              onClick={() => setShowAddPhone((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg bg-[#2583EB]/15 px-2.5 py-1 text-xs font-semibold text-[#60A5FA] hover:bg-[#2583EB]/25 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> {showAddPhone ? 'Cerrar' : 'Agregar'}
            </button>
          </div>

          {showAddPhone && (
            <div className="rounded-xl border border-[#2583EB]/40 bg-slate-950 p-3.5 space-y-2.5">
              <p className="text-xs font-bold text-[#60A5FA]">Nuevo Teléfono Encontrado</p>
              <input
                type="text"
                placeholder="Ej. 809-555-9988"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newPhoneType}
                  onChange={(e) => setNewPhoneType(Number(e.target.value) as PhoneType)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                >
                  {Object.entries(PHONE_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Parentesco (Esposa, Trabajo...)"
                  value={newPhoneRel}
                  onChange={(e) => setNewPhoneRel(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <input
                type="text"
                placeholder="Nota rápida"
                value={newPhoneNotes}
                onChange={(e) => setNewPhoneNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
              />
              <button
                type="button"
                disabled={!newPhone.trim() || addPhoneMutation.isPending}
                onClick={() => addPhoneMutation.mutate()}
                className="w-full rounded-lg bg-[#2583EB] py-1.5 text-xs font-bold text-white hover:bg-[#1d6fd1] disabled:opacity-50 cursor-pointer"
              >
                Guardar Teléfono
              </button>
            </div>
          )}

          <div className="space-y-3 max-h-[560px] overflow-y-auto pr-1">
            {client.phones.map((p: ClientPhoneDto) => {
              const cleanDigits = p.phoneNumber.replace(/\D/g, '');
              const isSelected = actionPhoneUsed === p.phoneNumber;
              return (
                <div
                  key={p.id}
                  className={`rounded-xl border p-3.5 transition ${
                    isSelected
                      ? 'border-[#2583EB] bg-[#2583EB]/5'
                      : 'border-slate-800 bg-slate-950'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-sm font-bold text-white">{p.phoneNumber}</p>
                      <p className="text-[11px] text-slate-400">
                        {PHONE_TYPE_LABELS[p.type]}
                        {p.relationship ? ` · ${p.relationship}` : ''}
                      </p>
                    </div>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${phoneStatusBadgeClass(p.status)}`}>
                      {PHONE_STATUS_LABELS[p.status]}
                    </span>
                  </div>

                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Intentos: <strong className="text-slate-200">{p.attemptCount}</strong> · Efectivos:{' '}
                    <strong className="text-emerald-400">{p.successfulContacts}</strong>
                    {p.lastAttemptAt ? ` · Últ.: ${formatDate(p.lastAttemptAt)}` : ''}
                  </p>
                  {p.notes && <p className="mt-1 text-[11px] italic text-slate-400">"{p.notes}"</p>}

                  {/* Acciones rápidas: Llamar, WhatsApp, Copiar, Usar */}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <a
                      href={`tel:${cleanDigits}`}
                      onClick={() => {
                        setActionPhoneUsed(p.phoneNumber);
                        setActionPhoneStatus(p.status);
                        setActionChannel(CollectionChannel.Call);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/20 px-2 py-1 text-[11px] font-semibold text-emerald-400 hover:bg-emerald-600/30"
                    >
                      <PhoneCall className="h-3 w-3" /> Llamar
                    </a>
                    <a
                      href={`https://wa.me/${cleanDigits.length === 10 ? '1' + cleanDigits : cleanDigits}`}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => {
                        setActionPhoneUsed(p.phoneNumber);
                        setActionPhoneStatus(p.status);
                        setActionChannel(CollectionChannel.WhatsApp);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-green-600/20 px-2 py-1 text-[11px] font-semibold text-green-400 hover:bg-green-600/30"
                    >
                      <MessageCircle className="h-3 w-3" /> WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => copyText(p.phoneNumber, 'Teléfono')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800 cursor-pointer"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActionPhoneUsed(p.phoneNumber);
                        setActionPhoneStatus(p.status);
                        toast.info(`Teléfono ${p.phoneNumber} preseleccionado en gestión.`);
                      }}
                      className="rounded-lg border border-[#2583EB]/40 px-2 py-1 text-[11px] font-semibold text-[#60A5FA] hover:bg-[#2583EB]/15 cursor-pointer"
                    >
                      Usar
                    </button>
                  </div>

                  {/* Selector de Estado en 1 clic */}
                  <div className="mt-2.5 grid grid-cols-2 gap-1">
                    {[
                      { s: PhoneStatus.ActiveValidated, label: 'Activo / Validado', cls: 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25' },
                      { s: PhoneStatus.NoAnswerVoicemail, label: 'No contesta / Buzón', cls: 'bg-amber-500/15 text-amber-400 hover:bg-amber-500/25' },
                      { s: PhoneStatus.WrongNumber, label: 'Número Errado', cls: 'bg-orange-500/15 text-orange-400 hover:bg-orange-500/25' },
                      { s: PhoneStatus.OutOfServiceBlocked, label: 'Fuera de Servicio', cls: 'bg-rose-500/15 text-rose-400 hover:bg-rose-500/25' },
                    ].map((btn) => (
                      <button
                        key={btn.s}
                        type="button"
                        onClick={() => phoneStatusMutation.mutate({ phoneId: p.id, status: btn.s })}
                        className={`rounded-md px-2 py-1 text-[10px] font-bold transition cursor-pointer ${btn.cls} ${
                          p.status === btn.s ? 'ring-1 ring-white/50' : 'opacity-75'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>

                  {/* Edición rápida de parentesco / nota */}
                  {editingPhoneId === p.id ? (
                    <div className="mt-2 space-y-1.5 border-t border-slate-800 pt-2">
                      <input
                        type="text"
                        value={editPhoneRel}
                        onChange={(e) => setEditPhoneRel(e.target.value)}
                        placeholder="Parentesco (Esposa, Trabajo...)"
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={editPhoneNotes}
                        onChange={(e) => setEditPhoneNotes(e.target.value)}
                        placeholder="Nota del teléfono"
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-white"
                      />
                      <div className="flex justify-end gap-1.5">
                        <button type="button" onClick={() => setEditingPhoneId(null)} className="text-[11px] text-slate-400 cursor-pointer">
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            phoneStatusMutation.mutate({
                              phoneId: p.id,
                              status: p.status,
                              relationship: editPhoneRel,
                              notes: editPhoneNotes,
                              recordAttempt: false,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded bg-[#2583EB] px-2 py-0.5 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          <Check className="h-3 w-3" /> Guardar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPhoneId(p.id);
                        setEditPhoneRel(p.relationship ?? '');
                        setEditPhoneNotes(p.notes ?? '');
                      }}
                      className="mt-2 text-[11px] text-slate-500 hover:text-slate-300 cursor-pointer"
                    >
                      Editar parentesco / nota
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* C. FORMULARIO INLINE DE NUEVA GESTIÓN / TIPIFICACIÓN / REPORTE DE PAGO */}
        <div className="xl:col-span-8 rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setFormTab('action')}
                className={`rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
                  formTab === 'action' ? 'bg-[#2583EB] text-white' : 'bg-slate-950 text-slate-400 hover:text-white'
                }`}
              >
                Registrar Gestión / Tipificación
              </button>
              <button
                type="button"
                onClick={() => setFormTab('payment')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
                  formTab === 'payment' ? 'bg-emerald-600 text-white' : 'bg-slate-950 text-slate-400 hover:text-white'
                }`}
              >
                <DollarSign className="h-3.5 w-3.5" /> Reportar Pago Realizado
              </button>
            </div>
            {activeAccount && (
              <span className="font-mono text-xs text-slate-400">
                Cuenta activa: <strong className="text-white">{activeAccount.externalAccountNumber}</strong>
              </span>
            )}
          </div>

          {!activeAccount ? (
            <p className="py-10 text-center text-sm text-slate-500">Este cliente no tiene cuentas de cobranza activas.</p>
          ) : isLocked ? (
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-8 text-center space-y-2">
              <Lock className="mx-auto h-7 w-7 text-slate-500" />
              <p className="text-sm font-bold text-slate-200">
                Gestión bloqueada — Estado {PORTFOLIO_ACCOUNT_STATUS_LABELS[activeAccount.status]}
              </p>
              <p className="text-xs text-slate-400">
                Solo un Supervisor puede reabrir este caso. Puedes consultar todo el historial en el DataGrid inferior.
              </p>
            </div>
          ) : formTab === 'action' ? (
            <div className="space-y-4">
              {/* Canal */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-400">Canal de Contacto</label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(COLLECTION_CHANNEL_LABELS).map(([k, label]) => {
                    const val = Number(k) as CollectionChannel;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setActionChannel(val)}
                        className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                          actionChannel === val
                            ? 'border-[#2583EB] bg-[#2583EB]/20 text-white'
                            : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-400">Teléfono / Medio Usado</label>
                  <input
                    type="text"
                    value={actionPhoneUsed}
                    onChange={(e) => setActionPhoneUsed(e.target.value)}
                    placeholder="Selecciona del panel o escribe..."
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-400">Categoría de Tipificación</label>
                  <select
                    value={selectedCategoryId}
                    onChange={(e) => {
                      setSelectedCategoryId(e.target.value ? Number(e.target.value) : '');
                      setActionDispId('');
                    }}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  >
                    <option value="">Todas las categorías...</option>
                    {dispositionTree.map((cat) => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-400">Subcategoría / Disposición</label>
                  <select
                    value={actionDispId}
                    onChange={(e) => {
                      const val = e.target.value ? Number(e.target.value) : '';
                      setActionDispId(val);
                      const found = allDispositions.find((d) => d.id === val);
                      if (found?.suggestedAccountStatus) setActionStatus(found.suggestedAccountStatus);
                    }}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  >
                    <option value="">Selecciona disposición...</option>
                    {filteredDispositions.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-400">Estado Resultante del Caso</label>
                  <select
                    value={actionStatus}
                    onChange={(e) => setActionStatus(Number(e.target.value) as PortfolioAccountStatus)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  >
                    {Object.entries(PORTFOLIO_ACCOUNT_STATUS_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>

                {(selectedDisposition?.requiresCallbackDate || actionCallback !== '') && (
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-amber-400">
                      Fecha y Hora de Callback (se agenda en Mi Día) *
                    </label>
                    <input
                      type="datetime-local"
                      value={actionCallback}
                      onChange={(e) => setActionCallback(e.target.value)}
                      className="w-full rounded-xl border border-amber-500/40 bg-slate-950 px-3 py-2 text-sm text-white"
                    />
                  </div>
                )}

                {(selectedDisposition?.requiresPromiseAmountAndDate ||
                  actionStatus === PortfolioAccountStatus.PromiseToPay) && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-emerald-400">Monto Prometido *</label>
                      <input
                        type="number"
                        value={actionPromiseAmount}
                        onChange={(e) => setActionPromiseAmount(e.target.value)}
                        placeholder="0.00"
                        className="w-full rounded-xl border border-emerald-500/40 bg-slate-950 px-3 py-2 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-emerald-400">Fecha de Promesa *</label>
                      <input
                        type="date"
                        value={actionPromiseDate}
                        onChange={(e) => setActionPromiseDate(e.target.value)}
                        className="w-full rounded-xl border border-emerald-500/40 bg-slate-950 px-3 py-2 text-sm text-white"
                      />
                    </div>
                  </>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-400">
                  Observación / Nota de Gestión *{' '}
                  {actionStatus === PortfolioAccountStatus.RefusedToPay && (
                    <span className="text-rose-400">(Obligatorio: se escalará a bandeja del Supervisor)</span>
                  )}
                </label>
                <textarea
                  rows={3}
                  value={actionNotes}
                  onChange={(e) => setActionNotes(e.target.value)}
                  placeholder="Resume la conversación, acuerdos, objeciones o datos relevantes..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setActionCallback(new Date(Date.now() + 86_400_000).toISOString().slice(0, 16))}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:underline cursor-pointer"
                >
                  <Clock className="h-3.5 w-3.5" /> + Programar Callback para mañana
                </button>
                <button
                  type="button"
                  disabled={!actionNotes.trim() || logActionMutation.isPending}
                  onClick={() => logActionMutation.mutate()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2583EB] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1d6fd1] disabled:opacity-50 cursor-pointer"
                >
                  <Send className="h-4 w-4" /> Guardar Gestión
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                Los pagos registrados por agentes entran en estado <strong>REPORTADO</strong> y suman a la recuperación real únicamente cuando el <strong>Supervisor</strong> o la carga bancaria los concilian.
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-400">Monto Pagado *</label>
                  <input
                    type="number"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-400">Fecha del Pago</label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-400">Medio / Canal</label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(Number(e.target.value) as PaymentMethod)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  >
                    {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-400">Número de Referencia / Voucher</label>
                  <input
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="Ej. TRF-884422"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-400">Comprobante (imagen / PDF)</label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-300 hover:border-[#2583EB]">
                    <Upload className="h-4 w-4 text-[#2583EB]" />
                    <span className="truncate">{payEvidenceName || 'Adjuntar comprobante (máx 4.5 MB)...'}</span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => handleEvidenceUpload(e.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-400">Notas del Comprobante</label>
                <textarea
                  rows={2}
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!payAmount || Number(payAmount) <= 0 || reportPaymentMutation.isPending}
                  onClick={() => reportPaymentMutation.mutate()}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
                >
                  <DollarSign className="h-4 w-4" /> Registrar Pago Reportado
                </button>
              </div>
            </div>
          )}

          {/* Oportunidades de Tarjeta del Cliente */}
          {client.cardLeads.length > 0 && (
            <div className="border-t border-slate-800 pt-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Oportunidades de Tarjeta ({client.cardLeads.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {client.cardLeads.map((l) => (
                  <Link
                    key={l.id}
                    to="/card-sales"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs hover:border-[#2583EB]"
                  >
                    <CreditCard className="h-3.5 w-3.5 text-[#2583EB]" />
                    <span className="font-semibold text-white">{l.cardCatalogName ?? 'Tarjeta Preaprobada'}</span>
                    <span className="rounded bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold text-blue-400">
                      {CARD_LEAD_STAGE_LABELS[l.stage]}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* D. DATAGRID INTERACTIVO DE HISTORIAL DE GESTIONES DEL DEUDOR */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
        {/* Contadores rápidos */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5">
            <p className="text-[11px] text-slate-400">Total Gestiones</p>
            <p className="text-lg font-bold text-white">{client.totalInteractions}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5">
            <p className="text-[11px] text-slate-400">Contactos Efectivos</p>
            <p className="text-lg font-bold text-emerald-400">{client.effectiveContactsCount}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5">
            <p className="text-[11px] text-slate-400">Promesas Previas</p>
            <p className="text-lg font-bold text-purple-400">{client.previousPromisesCount}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5">
            <p className="text-[11px] text-slate-400">Promesas Rotas</p>
            <p className="text-lg font-bold text-rose-400">{client.brokenPromisesCount}</p>
          </div>
        </div>

        {/* Filtros del DataGrid */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-white">
            Historial Completo de Gestiones ({interactionsPage?.totalCount ?? 0})
          </h2>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={intSearch}
                onChange={(e) => {
                  setIntSearch(e.target.value);
                  setIntPage(1);
                }}
                placeholder="Buscar nota, teléfono o cuenta..."
                className="rounded-xl border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-white"
              />
            </div>
            <select
              value={intChannel}
              onChange={(e) => {
                setIntChannel(e.target.value ? (Number(e.target.value) as CollectionChannel) : '');
                setIntPage(1);
              }}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            >
              <option value="">Todos los canales</option>
              {Object.entries(COLLECTION_CHANNEL_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <select
              value={intDispId}
              onChange={(e) => {
                setIntDispId(e.target.value ? Number(e.target.value) : '');
                setIntPage(1);
              }}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            >
              <option value="">Todas las tipificaciones</option>
              {allDispositions.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
            <select
              value={intSortBy}
              onChange={(e) => setIntSortBy(e.target.value as 'date' | 'amount' | 'callback')}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            >
              <option value="date">Ordenar: Fecha</option>
              <option value="amount">Ordenar: Monto Promesa</option>
              <option value="callback">Ordenar: Callback</option>
            </select>
          </div>
        </div>

        {/* Tabla 10 columnas */}
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="min-w-full divide-y divide-slate-800 text-xs">
            <thead className="bg-slate-950 text-slate-400">
              <tr>
                <th className="px-3 py-2.5 text-left">Fecha y Hora</th>
                <th className="px-3 py-2.5 text-left">Agente</th>
                <th className="px-3 py-2.5 text-left">Canal</th>
                <th className="px-3 py-2.5 text-left">Teléfono Usado</th>
                <th className="px-3 py-2.5 text-left">Estado Teléfono</th>
                <th className="px-3 py-2.5 text-left">Tipificación</th>
                <th className="px-3 py-2.5 text-left">Estado Resultante</th>
                <th className="px-3 py-2.5 text-right">Monto Promesa</th>
                <th className="px-3 py-2.5 text-left">Próximo Callback</th>
                <th className="px-3 py-2.5 text-left">Observación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 bg-slate-900">
              {(interactionsPage?.items ?? []).map((item) => (
                <tr
                  key={item.id}
                  onClick={() => setSelectedInteraction(item)}
                  className="hover:bg-slate-800/60 cursor-pointer transition"
                >
                  <td className="px-3 py-2.5 whitespace-nowrap text-slate-200">{formatDateTime(item.actionDate)}</td>
                  <td className="px-3 py-2.5 font-semibold text-white">{item.agentName}</td>
                  <td className="px-3 py-2.5">{COLLECTION_CHANNEL_LABELS[item.channel]}</td>
                  <td className="px-3 py-2.5 font-mono text-slate-300">{item.phoneUsed ?? '—'}</td>
                  <td className="px-3 py-2.5">
                    {item.phoneStatusAtAction ? (
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${phoneStatusBadgeClass(item.phoneStatusAtAction)}`}>
                        {PHONE_STATUS_LABELS[item.phoneStatusAtAction]}
                      </span>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <p className="font-semibold text-sky-400">{item.dispositionName ?? 'Gestión general'}</p>
                    {item.dispositionCategoryName && (
                      <p className="text-[10px] text-slate-500">{item.dispositionCategoryName}</p>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
                      {PORTFOLIO_ACCOUNT_STATUS_LABELS[item.resultingStatus]}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-emerald-400">
                    {item.promisedAmount ? formatCurrency(item.promisedAmount) : '—'}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-amber-400">
                    {item.callbackScheduledAt ? formatDateTime(item.callbackScheduledAt) : '—'}
                  </td>
                  <td className="px-3 py-2.5 max-w-[220px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-slate-300">{item.notes}</span>
                      <Eye className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    </div>
                  </td>
                </tr>
              ))}
              {!intFetching && (interactionsPage?.items.length ?? 0) === 0 && (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                    No hay gestiones registradas con los filtros actuales.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {totalIntPages > 1 && (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={intPage <= 1}
              onClick={() => setIntPage((p) => p - 1)}
              className="rounded-lg border border-slate-700 px-3 py-1 text-xs disabled:opacity-40 cursor-pointer"
            >
              Anterior
            </button>
            <span className="text-xs text-slate-400">Página {intPage} de {totalIntPages}</span>
            <button
              type="button"
              disabled={intPage >= totalIntPages}
              onClick={() => setIntPage((p) => p + 1)}
              className="rounded-lg border border-slate-700 px-3 py-1 text-xs disabled:opacity-40 cursor-pointer"
            >
              Siguiente
            </button>
          </div>
        )}
      </div>

      {/* WIDE SLIDE-OVER DETAIL DRAWER FOR SELECTED INTERACTION */}
      {selectedInteraction && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-xl flex-col border-l border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white">Detalle de Gestión #{selectedInteraction.id}</h3>
                <p className="text-xs text-slate-400">
                  {formatDateTime(selectedInteraction.actionDate)} · Cuenta {selectedInteraction.externalAccountNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInteraction(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 flex-1 space-y-4 overflow-y-auto text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-950 p-3">
                  <p className="text-[11px] text-slate-400">Agente</p>
                  <p className="font-semibold text-white">{selectedInteraction.agentName}</p>
                </div>
                <div className="rounded-xl bg-slate-950 p-3">
                  <p className="text-[11px] text-slate-400">Canal / Teléfono</p>
                  <p className="font-semibold text-white">
                    {COLLECTION_CHANNEL_LABELS[selectedInteraction.channel]} · {selectedInteraction.phoneUsed ?? '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-950 p-3">
                  <p className="text-[11px] text-slate-400">Tipificación</p>
                  <p className="font-semibold text-sky-400">
                    {selectedInteraction.dispositionCategoryName ? `${selectedInteraction.dispositionCategoryName} → ` : ''}
                    {selectedInteraction.dispositionName ?? 'General'}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-950 p-3">
                  <p className="text-[11px] text-slate-400">Estado Resultante</p>
                  <p className="font-semibold text-white">
                    {PORTFOLIO_ACCOUNT_STATUS_LABELS[selectedInteraction.resultingStatus]}
                  </p>
                </div>
              </div>
              {selectedInteraction.promisedAmount && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                  <p className="text-xs font-bold text-emerald-400">Promesa Registrada</p>
                  <p className="text-base font-bold text-white">
                    {formatCurrency(selectedInteraction.promisedAmount)} — {selectedInteraction.promiseDate ? formatDate(selectedInteraction.promiseDate) : '—'}
                  </p>
                </div>
              )}
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">Observación Completa</p>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">{selectedInteraction.notes}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
