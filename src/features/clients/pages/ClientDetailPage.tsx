import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertOctagon,
  ArrowLeft,
  Calculator,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  DollarSign,
  ExternalLink,
  Eye,
  FastForward,
  Lock,
  MessageCircle,
  Phone,
  PhoneCall,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/axios';
import { AppRoles } from '@/config/permissions';
import { useAuth } from '@/features/auth/AuthContext';
import { bpoApi } from '@/features/bpo/api';
import { useClient360, useClientInteractions, useContactTemplates, useDispositions } from '@/features/bpo/hooks';
import { enterpriseApi } from '@/features/enterprise/api';
import type { ClientInteractionGridItemDto, ClientPhoneDto } from '@/features/bpo/types';
import {
  CARD_LEAD_STAGE_LABELS,
  COLLECTION_CHANNEL_LABELS,
  CollectionChannel,
  CollectionOutcome,
  ContactTemplateChannel,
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

function phoneStatusDotClass(status?: PhoneStatus | null): string {
  switch (status) {
    case PhoneStatus.ActiveValidated:
      return 'bg-emerald-500';
    case PhoneStatus.NoAnswerVoicemail:
      return 'bg-amber-500';
    case PhoneStatus.WrongNumber:
      return 'bg-orange-500';
    case PhoneStatus.OutOfServiceBlocked:
      return 'bg-rose-500';
    default:
      return 'bg-slate-400';
  }
}

function phoneStatusBadgeClass(status?: PhoneStatus | null): string {
  switch (status) {
    case PhoneStatus.ActiveValidated:
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/80 dark:text-slate-200 dark:border-slate-700';
    case PhoneStatus.NoAnswerVoicemail:
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700';
    case PhoneStatus.WrongNumber:
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700';
    case PhoneStatus.OutOfServiceBlocked:
      return 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700';
    default:
      return 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700';
  }
}

export function ClientDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const clientId = Number(id);
  const qc = useQueryClient();
  const { user: currentUser } = useAuth();

  const { data: client, isLoading } = useClient360(clientId);
  const { data: dispositionTree = [] } = useDispositions();
  const { data: contactTemplates = [] } = useContactTemplates();
  const { data: compliance } = useQuery({
    queryKey: ['enterprise', 'compliance', clientId],
    queryFn: () => enterpriseApi.checkCompliance(clientId),
    enabled: clientId > 0,
  });
  const { data: unified } = useQuery({
    queryKey: ['clients', 'unified', clientId],
    queryFn: async () =>
      (
        await apiClient.get<{
          documentNumber: string;
          totalAccounts: number;
          totalDebt: number;
          totalPaid: number;
          totalRemainingBalance: number;
          accounts: Array<{
            id: number;
            clientId?: number | null;
            externalAccountNumber: string;
            portfolioName: string;
            sourceEntity: string;
            currency: string;
            productName?: string | null;
            totalDebt: number;
            paidAmount: number;
            remainingBalance: number;
            daysPastDue: number;
            status: PortfolioAccountStatus;
            assignedCollectorName?: string | null;
          }>;
          contactedTodayByOthers: Array<{
            agentName: string;
            channel: CollectionChannel;
            actionDate: string;
            accountNumber: string;
          }>;
        }>(`/clients/${clientId}/unified`)
      ).data,
    enabled: clientId > 0,
  });
  const [overrideContactLimit, setOverrideContactLimit] = useState(false);
  const [sendingQuickContact, setSendingQuickContact] = useState(false);

  const [ahtSeconds, setAhtSeconds] = useState(0);
  useEffect(() => {
    setAhtSeconds(0);
    const timer = window.setInterval(() => setAhtSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [clientId]);

  const formatTimer = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  const [showTools, setShowTools] = useState(false);
  const [calcDiscountPct, setCalcDiscountPct] = useState(10);
  const [calcInstallments, setCalcInstallments] = useState(3);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [goNextAfterSave, setGoNextAfterSave] = useState(false);

  const [selectedAccountId, setSelectedAccountId] = useState<number>(0);
  useEffect(() => {
    if (client && client.accounts.length > 0 && !client.accounts.some((a) => a.id === selectedAccountId)) {
      const firstAcc = client.accounts[0];
      if (firstAcc) setSelectedAccountId(firstAcc.id);
    }
  }, [client, selectedAccountId]);

  const activeAccount = client?.accounts.find((a) => a.id === selectedAccountId) ?? client?.accounts[0] ?? null;

  const [formTab, setFormTab] = useState<'action' | 'payment'>('action');

  const [showAddPhone, setShowAddPhone] = useState(false);
  const [newPhone, setNewPhone] = useState('');
  const [newPhoneType, setNewPhoneType] = useState<PhoneType>(PhoneType.Mobile);
  const [newPhoneRel, setNewPhoneRel] = useState('');
  const [newPhoneNotes, setNewPhoneNotes] = useState('');

  const [editingPhoneId, setEditingPhoneId] = useState<number | null>(null);
  const [editPhoneRel, setEditPhoneRel] = useState('');
  const [editPhoneNotes, setEditPhoneNotes] = useState('');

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

  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>(PaymentMethod.Transfer);
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payEvidenceName, setPayEvidenceName] = useState('');
  const [payEvidenceType, setPayEvidenceType] = useState('');
  const [payEvidenceBase64, setPayEvidenceBase64] = useState('');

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
        callDurationSeconds: ahtSeconds > 0 ? ahtSeconds : undefined,
        dispositionCategoryId: selectedDisposition?.categoryId ?? (selectedCategoryId === '' ? undefined : selectedCategoryId),
        dispositionId: selectedDisposition?.id,
        callbackScheduledAt: actionCallback ? new Date(actionCallback).toISOString() : undefined,
        promiseDate: actionPromiseDate ? new Date(actionPromiseDate).toISOString() : undefined,
        promisedAmount: actionPromiseAmount ? Number(actionPromiseAmount) : undefined,
        notes: actionNotes.trim(),
      }),
    onSuccess: async () => {
      toast.success('Gestión registrada y auditoría actualizada.');
      setActionNotes('');
      setActionCallback('');
      setActionPromiseDate('');
      setActionPromiseAmount('');
      invalidateAll();
      if (goNextAfterSave) {
        setGoNextAfterSave(false);
        const next = await enterpriseApi.getNextPowerDialer(clientId);
        if (next.hasNext && next.clientId) {
          toast.info(`Power Dialer → ${next.debtorName} (${next.reason})`);
          navigate(`/clients/${next.clientId}`);
        } else {
          toast.info('¡Cola completada! No quedan casos pendientes.');
        }
      }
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

  const portalLinkMutation = useMutation({
    mutationFn: () => enterpriseApi.generatePortalLink(activeAccount!.id),
    onSuccess: (res) => {
      const fullUrl = `${window.location.origin}${res.relativeUrl}`;
      navigator.clipboard.writeText(fullUrl);
      toast.success(`Enlace de Autopago copiado: ${fullUrl}`);
    },
    onError: (err: Error) => toast.error(err.message || 'No se pudo generar enlace de autopago.'),
  });

  const handleSendTemplate = async (forcedChannel?: ContactTemplateChannel) => {
    if (!client || !activeAccount) return;
    if (isContactBlocked && !overrideContactLimit) {
      toast.error('Este cliente alcanzó el límite de contactos permitidos hoy o está fuera de horario.');
      return;
    }
    const tpl =
      contactTemplates.find((t) => t.id === Number(selectedTemplateId)) ??
      (forcedChannel !== undefined
        ? contactTemplates.find((t) => t.channel === forcedChannel)
        : undefined);

    setSendingQuickContact(true);
    try {
      let paymentLink = '';
      const rawBody =
        tpl?.body ??
        'Hola {{cliente}}, le contactamos sobre su cuenta {{cuenta}} con {{banco}}. Saldo pendiente: RD${{saldo}} ({{dias_atraso}} días de atraso). Enlace de pago: {{enlace_pago}}';
      if (/\{\{?enlace(_de)?_pago\}?\}/i.test(rawBody)) {
        try {
          const linkRes = await enterpriseApi.generatePortalLink(activeAccount.id);
          paymentLink = `${window.location.origin}${linkRes.relativeUrl}`;
        } catch {
          paymentLink = `${window.location.origin}/login`;
        }
      }

      const msg = rawBody
        .replace(/\{\{?cliente\}?\}/gi, client.fullName)
        .replace(/\{\{?nombre\}?\}/gi, client.fullName)
        .replace(/\{\{?banco\}?\}/gi, activeAccount.sourceEntity)
        .replace(/\{\{?cuenta\}?\}/gi, activeAccount.externalAccountNumber)
        .replace(/\{\{?saldo\}?\}/gi, formatCurrency(activeAccount.remainingBalance, activeAccount.currency))
        .replace(/\{\{?monto\}?\}/gi, formatCurrency(activeAccount.remainingBalance, activeAccount.currency))
        .replace(/\{\{?dias_atraso\}?\}/gi, String(activeAccount.daysPastDue))
        .replace(/\{\{?enlace(_de)?_pago\}?\}/gi, paymentLink)
        .replace(/\{\{?tarjeta\}?\}/gi, client.preapprovedCardName ?? 'Tarjeta Preaprobada')
        .replace(/\{\{?limite\}?\}/gi, String(client.preapprovedLimit ?? 0));

      const effectiveChannel = forcedChannel ?? tpl?.channel ?? ContactTemplateChannel.WhatsApp;
      const loggedChannel =
        effectiveChannel === ContactTemplateChannel.Email
          ? CollectionChannel.Email
          : CollectionChannel.WhatsApp;

      if (effectiveChannel === ContactTemplateChannel.WhatsApp) {
        const digits = (actionPhoneUsed || client.phone).replace(/\D/g, '');
        const intl = digits.length === 10 ? `1${digits}` : digits;
        window.open(`https://wa.me/${intl}?text=${encodeURIComponent(msg)}`, '_blank', 'noreferrer');
      } else {
        const subj = (tpl?.subject ?? `Información de su cuenta ${activeAccount.externalAccountNumber}`)
          .replace(/\{\{?cuenta\}?\}/gi, activeAccount.externalAccountNumber)
          .replace(/\{\{?banco\}?\}/gi, activeAccount.sourceEntity);
        window.open(`mailto:${client.email ?? ''}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(msg)}`, '_blank');
      }

      setActionChannel(loggedChannel);
      await bpoApi.logAccountAction(activeAccount.id, {
        channel: loggedChannel,
        outcome: CollectionOutcome.NoContact,
        newStatus: activeAccount.status === PortfolioAccountStatus.Pending ? PortfolioAccountStatus.Contacted : activeAccount.status,
        phoneUsed: actionPhoneUsed || client.phone || undefined,
        notes: `Contacto rápido enviado por ${loggedChannel === CollectionChannel.WhatsApp ? 'WhatsApp' : 'Correo'}${tpl ? ` (${tpl.name})` : ''}.`,
      });
      invalidateAll();
      qc.invalidateQueries({ queryKey: ['enterprise', 'compliance', clientId] });
      qc.invalidateQueries({ queryKey: ['clients', 'unified', clientId] });
      toast.success(
        `${loggedChannel === CollectionChannel.WhatsApp ? 'WhatsApp' : 'Correo'} abierto y gestión guardada automáticamente.`,
      );
    } catch {
      toast.error('No se pudo registrar el envío automático.');
    } finally {
      setSendingQuickContact(false);
    }
  };

  if (isLoading) {
    return <div className="p-10 text-center text-sm text-slate-400">Cargando ficha del cliente...</div>;
  }

  if (!client) {
    return <div className="p-10 text-center text-sm text-rose-400">Cliente no encontrado o fuera de tu asignación.</div>;
  }

  const isSupervisorOrAdmin =
    currentUser?.role === AppRoles.Supervisor ||
    currentUser?.role === AppRoles.TenantAdmin ||
    currentUser?.role === AppRoles.Admin;
  const isContactBlocked = Boolean(
    compliance && (Boolean(compliance.warningMessage) || compliance.contactsToday >= compliance.maxDailyContacts),
  );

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

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <Clock className="h-3.5 w-3.5 text-[#2583EB]" /> Tiempo: {formatTimer(ahtSeconds)}
          </span>
          {compliance && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium ${
                isContactBlocked
                  ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300'
                  : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300'
              }`}
            >
              <ShieldAlert className={`h-3.5 w-3.5 ${isContactBlocked ? 'text-rose-500' : 'text-emerald-500'}`} />
              {compliance.warningMessage ??
                `Control de contacto al día · Hoy: ${compliance.contactsToday}/${compliance.maxDailyContacts} (${String(compliance.legalStartHour).padStart(2, '0')}:00-${String(compliance.legalEndHour).padStart(2, '0')}:00)`}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {activeAccount && !isLocked && (
            <>
              <button
                type="button"
                disabled={sendingQuickContact || (isContactBlocked && !overrideContactLimit)}
                onClick={() => void handleSendTemplate(ContactTemplateChannel.WhatsApp)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-3 py-1.5 font-semibold text-white hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp 1 clic
              </button>
              <button
                type="button"
                disabled={sendingQuickContact || (isContactBlocked && !overrideContactLimit)}
                onClick={() => void handleSendTemplate(ContactTemplateChannel.Email)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5 text-[#2583EB]" /> Correo 1 clic
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowTools((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Calculator className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            {showTools ? 'Ocultar Guion y Calculadora' : 'Guion / Calculadora'}
          </button>
          {activeAccount && !isLocked && (
            <button
              type="button"
              disabled={portalLinkMutation.isPending}
              onClick={() => portalLinkMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" /> Enlace de Pago
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              const next = await enterpriseApi.getNextPowerDialer(clientId);
              if (next.hasNext && next.clientId) {
                toast.info(`Siguiente caso: ${next.debtorName} (${next.reason})`);
                navigate(`/clients/${next.clientId}`);
              } else {
                toast.info('No hay más casos pendientes en tu lista.');
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2583EB] px-3 py-1.5 font-semibold text-white hover:bg-[#1d6fd1] cursor-pointer"
          >
            <FastForward className="h-3.5 w-3.5" /> Siguiente Caso
          </button>
        </div>
      </div>

      {isContactBlocked && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          <div className="flex items-center gap-2 font-semibold">
            <AlertOctagon className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>
              Regla de protección al cliente activa:{' '}
              {compliance?.warningMessage ||
                `ya se realizaron ${compliance?.contactsToday} de ${compliance?.maxDailyContacts} contactos permitidos hoy.`}
            </span>
          </div>
          {isSupervisorOrAdmin && (
            <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={overrideContactLimit}
                onChange={(e) => setOverrideContactLimit(e.target.checked)}
                className="h-4 w-4 rounded border-rose-400 text-rose-600"
              />
              Autorizar contacto excepcional (Supervisor)
            </label>
          )}
        </div>
      )}

      {unified && unified.contactedTodayByOthers.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2 font-semibold">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Aviso: otro agente ({unified.contactedTodayByOthers[0]?.agentName}) ya contactó a este
              cliente hoy ({formatDateTime(unified.contactedTodayByOthers[0]?.actionDate)}) en la
              cuenta {unified.contactedTodayByOthers[0]?.accountNumber}. Revisa el historial antes de
              volver a llamar.
            </span>
          </div>
        </div>
      )}

      {unified && unified.totalAccounts > 1 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Vista Unificada por Cédula ({unified.documentNumber})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Este cliente tiene {unified.totalAccounts} cuentas activas en distintas carteras.
                Saldo total consolidado:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {formatCurrency(unified.totalRemainingBalance)}
                </strong>
              </p>
            </div>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {unified.accounts.map((acc) => {
              const isCurrent = acc.id === activeAccount?.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    if (acc.clientId && acc.clientId !== clientId) {
                      navigate(`/clients/${acc.clientId}`);
                    } else {
                      setSelectedAccountId(acc.id);
                    }
                  }}
                  className={`rounded-xl border p-3 text-left text-xs transition cursor-pointer ${
                    isCurrent
                      ? 'border-[#1D4ED8] bg-[#EFF6FF] dark:border-[#3B82F6] dark:bg-[#223049]'
                      : 'border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white truncate">
                      {acc.sourceEntity}
                    </span>
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {acc.daysPastDue} días
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 truncate">
                    {acc.productName ?? 'Cuenta'} · {acc.externalAccountNumber}
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formatCurrency(acc.remainingBalance, acc.currency)}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {acc.assignedCollectorName ?? 'Sin asignar'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {showTools && activeAccount && (
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-3">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Guion Sugerido ({activeAccount.daysPastDue} días mora)</h3>
            <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              "Buen día Sr./Sra. <strong>{client.fullName}</strong>, le llamamos en representación de <strong>{activeAccount.sourceEntity}</strong> sobre su {activeAccount.productName ?? 'cuenta'} terminada en <strong>{activeAccount.externalAccountNumber.slice(-4)}</strong>. Actualmente presenta un balance de <strong>{formatCurrency(activeAccount.remainingBalance, activeAccount.currency)}</strong>. Hoy tenemos disponible una alternativa preferencial para regularizar su historial..."
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Calculadora de Quita / Cuotas</h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="text-slate-500 dark:text-slate-400">% Quita</label>
                <input type="number" min={0} max={60} value={calcDiscountPct} onChange={(e) => setCalcDiscountPct(Number(e.target.value))} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
              </div>
              <div>
                <label className="text-slate-500 dark:text-slate-400">Cuotas</label>
                <input type="number" min={1} max={24} value={calcInstallments} onChange={(e) => setCalcInstallments(Math.max(1, Number(e.target.value)))} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              <p>Pago único con {calcDiscountPct}% quita: <strong className="text-slate-900 dark:text-white">{formatCurrency(activeAccount.remainingBalance * (1 - calcDiscountPct / 100), activeAccount.currency)}</strong></p>
              <p>En {calcInstallments} cuotas: <strong className="text-slate-900 dark:text-white">{formatCurrency((activeAccount.remainingBalance * (1 - calcDiscountPct / 100)) / calcInstallments, activeAccount.currency)} / cuota</strong></p>
              {calcDiscountPct > 15 && (
                <p className="font-semibold text-amber-600 dark:text-amber-400">Requiere aprobación de Supervisor (&gt;15%).</p>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Enviar Plantilla 1-Clic</h3>
            <select
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="">Selecciona plantilla WhatsApp / Correo...</option>
              {contactTemplates.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
            <button
              type="button"
              disabled={!selectedTemplateId || sendingQuickContact || (isContactBlocked && !overrideContactLimit)}
              onClick={() => void handleSendTemplate()}
              className="w-full rounded-xl bg-[#2583EB] py-2 text-xs font-semibold text-white hover:bg-[#1d6fd1] disabled:opacity-50 cursor-pointer"
            >
              {sendingQuickContact ? 'Enviando...' : 'Enviar y guardar gestión'}
            </button>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-start gap-4">
            <Link
              to="/clients"
              className="mt-1 rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:text-white"
              title="Volver a Clientes"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            {client.photoUrl ? (
              <img
                src={client.photoUrl}
                alt={client.fullName}
                className="h-14 w-14 rounded-2xl object-cover ring-1 ring-slate-200 dark:ring-slate-700"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-lg font-bold text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700">
                {initials || 'CF'}
              </div>
            )}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">{client.fullName}</h1>
                {activeAccount && (
                  <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-0.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {PORTFOLIO_ACCOUNT_STATUS_LABELS[activeAccount.status]}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => copyText(client.documentNumber, 'Cédula')}
                  className="inline-flex items-center gap-1.5 font-mono text-slate-700 hover:text-[#2583EB] dark:text-slate-300 dark:hover:text-[#60A5FA] cursor-pointer"
                >
                  <span>Cédula: {client.documentNumber}</span>
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <span>Correo: {client.email}</span>
                {activeAccount && (
                  <span>
                    Banco: <strong className="text-slate-700 dark:text-slate-200">{activeAccount.sourceEntity}</strong> · Producto:{' '}
                    <strong className="text-slate-700 dark:text-slate-200">{activeAccount.productName ?? 'Bancario'}</strong>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Saldo en Mora</p>
              <p className="text-base font-bold text-slate-900 dark:text-white">
                {formatCurrency(activeAccount?.remainingBalance ?? client.totalDebt, activeAccount?.currency)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Días de Mora</p>
              <p className={`text-base font-bold ${(activeAccount?.daysPastDue ?? 0) >= 60 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
                {activeAccount?.daysPastDue ?? 0} días
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Conciliado Real</p>
              <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(client.totalReconciledPaid)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Reportado Pend.</p>
              <p className="text-base font-bold text-amber-600 dark:text-amber-400">{formatCurrency(client.totalReportedPending)}</p>
            </div>
          </div>
        </div>

        {client.accounts.length > 1 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Cuentas del deudor:</span>
            {client.accounts.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => setSelectedAccountId(acc.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                  acc.id === activeAccount?.id
                    ? 'border-[#2583EB] bg-[#2583EB]/10 text-[#092B59] dark:text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {acc.externalAccountNumber} · {acc.sourceEntity} ({formatCurrency(acc.remainingBalance, acc.currency)})
              </button>
            ))}
          </div>
        )}
      </div>

      {isPromise && activeAccount?.nextPromiseDate && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 border-l-4 border-l-indigo-500 bg-white px-4 py-3 shadow-xs dark:border-slate-800 dark:border-l-indigo-400 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <CalendarClock className="h-4 w-4 text-indigo-500 shrink-0" />
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
              <strong>Promesa Vigente:</strong> {formatCurrency(activeAccount.nextPromiseAmount ?? 0, activeAccount.currency)} para el {formatDate(activeAccount.nextPromiseDate)}{' '}
              <span className="text-slate-500 dark:text-slate-400">({getCountdownLabel(activeAccount.nextPromiseDate)})</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFormTab('payment')}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            Reportar Pago
          </button>
        </div>
      )}

      {isPaid && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 border-l-4 border-l-emerald-500 bg-white px-4 py-3 shadow-xs dark:border-slate-800 dark:border-l-emerald-400 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
              <strong>Cuenta Saldada / Pago Validado.</strong> Cobranza bloqueada (solo Supervisor puede reabrir).
            </p>
          </div>
          {client.hasPreapprovedCard && (
            <button
              type="button"
              onClick={() => crossSellMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2583EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1d6fd1] cursor-pointer"
            >
              <CreditCard className="h-3.5 w-3.5" /> Ofrecer Tarjeta Preaprobada
            </button>
          )}
        </div>
      )}

      {isReturned && (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 border-l-4 border-l-amber-500 bg-white px-4 py-3 shadow-xs dark:border-slate-800 dark:border-l-amber-400 dark:bg-slate-900">
          <Lock className="h-4 w-4 text-amber-500 shrink-0" />
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
            <strong>Caso DEVUELTO al Banco:</strong> gestión congelada (solo consulta histórica o reapertura por Supervisor).
          </p>
        </div>
      )}

      {isRefused && (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 border-l-4 border-l-rose-500 bg-white px-4 py-3 shadow-xs dark:border-slate-800 dark:border-l-rose-400 dark:bg-slate-900">
          <AlertOctagon className="h-4 w-4 text-rose-500 shrink-0" />
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
            <strong>Negado a Pago (Escalado a Supervisor):</strong> {activeAccount?.refusalReason ?? 'Sin detalle'}
          </p>
        </div>
      )}

      {client.hasPreapprovedCard && !isPaid && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 border-l-4 border-l-[#2583EB] bg-white px-4 py-2.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-[#2583EB] shrink-0" />
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
              <strong>Oferta Preaprobada:</strong> {client.preapprovedCardName ?? 'Tarjeta de Crédito'} hasta{' '}
              <strong>{formatCurrency(client.preapprovedLimit ?? 0)}</strong>
            </p>
          </div>
          <button
            type="button"
            disabled={crossSellMutation.isPending}
            onClick={() => crossSellMutation.mutate()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#2583EB] hover:text-[#2583EB] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <CreditCard className="h-3.5 w-3.5" /> Crear Oportunidad en Pipeline
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">

        <div className="xl:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Phone className="h-4 w-4 text-[#2583EB]" /> Teléfonos ({client.phones.length})
            </h2>
            <button
              type="button"
              onClick={() => setShowAddPhone((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> {showAddPhone ? 'Cerrar' : 'Agregar'}
            </button>
          </div>

          {showAddPhone && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5 dark:border-slate-700 dark:bg-slate-950">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Nuevo Teléfono</p>
              <input
                type="text"
                placeholder="Ej. 809-555-9988"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newPhoneType}
                  onChange={(e) => setNewPhoneType(Number(e.target.value) as PhoneType)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  {Object.entries(PHONE_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Parentesco"
                  value={newPhoneRel}
                  onChange={(e) => setNewPhoneRel(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <input
                type="text"
                placeholder="Nota rápida"
                value={newPhoneNotes}
                onChange={(e) => setNewPhoneNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <button
                type="button"
                disabled={!newPhone.trim() || addPhoneMutation.isPending}
                onClick={() => addPhoneMutation.mutate()}
                className="w-full rounded-lg bg-[#2583EB] py-1.5 text-xs font-semibold text-white hover:bg-[#1d6fd1] disabled:opacity-50 cursor-pointer"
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
                      ? 'border-[#2583EB] bg-slate-50/80 dark:bg-slate-800/40'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">{p.phoneNumber}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {PHONE_TYPE_LABELS[p.type]}
                        {p.relationship ? ` · ${p.relationship}` : ''}
                      </p>
                    </div>
                    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${phoneStatusBadgeClass(p.status)}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${phoneStatusDotClass(p.status)}`} />
                      {PHONE_STATUS_LABELS[p.status]}
                    </span>
                  </div>

                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Intentos: <strong className="text-slate-700 dark:text-slate-200">{p.attemptCount}</strong> · Efectivos:{' '}
                    <strong className="text-slate-700 dark:text-slate-200">{p.successfulContacts}</strong>
                    {p.lastAttemptAt ? ` · Últ.: ${formatDate(p.lastAttemptAt)}` : ''}
                  </p>
                  {p.notes && <p className="mt-1 text-[11px] italic text-slate-500 dark:text-slate-400">"{p.notes}"</p>}

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <a
                      href={`tel:${cleanDigits}`}
                      onClick={() => {
                        setActionPhoneUsed(p.phoneNumber);
                        setActionPhoneStatus(p.status);
                        setActionChannel(CollectionChannel.Call);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <PhoneCall className="h-3 w-3 text-slate-500" /> Llamar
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
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <MessageCircle className="h-3 w-3 text-emerald-500" /> WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => copyText(p.phoneNumber, 'Teléfono')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActionPhoneUsed(p.phoneNumber);
                        setActionPhoneStatus(p.status);
                        toast.info(`Teléfono ${p.phoneNumber} seleccionado.`);
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-[#2583EB] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-[#60A5FA] cursor-pointer"
                    >
                      Usar
                    </button>
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-1">
                    {[
                      { s: PhoneStatus.ActiveValidated, label: 'Activo / Validado', dot: 'bg-emerald-500' },
                      { s: PhoneStatus.NoAnswerVoicemail, label: 'No contesta', dot: 'bg-amber-500' },
                      { s: PhoneStatus.WrongNumber, label: 'Errado', dot: 'bg-orange-500' },
                      { s: PhoneStatus.OutOfServiceBlocked, label: 'Fuera servicio', dot: 'bg-rose-500' },
                    ].map((btn) => (
                      <button
                        key={btn.s}
                        type="button"
                        onClick={() => phoneStatusMutation.mutate({ phoneId: p.id, status: btn.s })}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-medium transition cursor-pointer ${
                          p.status === btn.s
                            ? 'border-[#2583EB] bg-[#2583EB]/10 text-slate-900 dark:text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${btn.dot}`} />
                        <span className="truncate">{btn.label}</span>
                      </button>
                    ))}
                  </div>

                  {editingPhoneId === p.id ? (
                    <div className="mt-2 space-y-1.5 border-t border-slate-200 pt-2 dark:border-slate-800">
                      <input
                        type="text"
                        value={editPhoneRel}
                        onChange={(e) => setEditPhoneRel(e.target.value)}
                        placeholder="Parentesco (Esposa, Trabajo...)"
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                      <input
                        type="text"
                        value={editPhoneNotes}
                        onChange={(e) => setEditPhoneNotes(e.target.value)}
                        placeholder="Nota del teléfono"
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                      <div className="flex justify-end gap-1.5">
                        <button type="button" onClick={() => setEditingPhoneId(null)} className="text-[11px] text-slate-500 cursor-pointer">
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
                      className="mt-2 text-[11px] text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
                    >
                      Editar parentesco / nota
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-8 rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setFormTab('action')}
                className={`rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer ${
                  formTab === 'action'
                    ? 'bg-[#2583EB] text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-slate-950 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Registrar Gestión / Tipificación
              </button>
              <button
                type="button"
                onClick={() => setFormTab('payment')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer ${
                  formTab === 'payment'
                    ? 'bg-[#2583EB] text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-slate-950 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <DollarSign className="h-3.5 w-3.5" /> Reportar Pago Realizado
              </button>
            </div>
            {activeAccount && (
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                Cuenta activa: <strong className="text-slate-900 dark:text-white">{activeAccount.externalAccountNumber}</strong>
              </span>
            )}
          </div>

          {!activeAccount ? (
            <p className="py-10 text-center text-sm text-slate-500">Este cliente no tiene cuentas de cobranza activas.</p>
          ) : isLocked ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-8 text-center space-y-2 dark:border-slate-800 dark:bg-slate-950">
              <Lock className="mx-auto h-7 w-7 text-slate-400" />
              <p className="text-sm font-bold text-slate-900 dark:text-slate-200">
                Gestión bloqueada — Estado {PORTFOLIO_ACCOUNT_STATUS_LABELS[activeAccount.status]}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Solo un Supervisor puede reabrir este caso. Puedes consultar todo el historial en el DataGrid inferior.
              </p>
            </div>
          ) : formTab === 'action' ? (
            <div className="space-y-4">

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">Canal de Contacto</label>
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
                            ? 'border-[#2583EB] bg-[#2583EB]/10 text-[#092B59] dark:text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:text-white'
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
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Teléfono / Medio Usado</label>
                  <input
                    type="text"
                    value={actionPhoneUsed}
                    onChange={(e) => setActionPhoneUsed(e.target.value)}
                    placeholder="Selecciona del panel o escribe..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Categoría de Tipificación</label>
                  <select
                    value={selectedCategoryId}
                    onChange={(e) => {
                      setSelectedCategoryId(e.target.value ? Number(e.target.value) : '');
                      setActionDispId('');
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="">Todas las categorías...</option>
                    {dispositionTree.map((cat) => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Subcategoría / Disposición</label>
                  <select
                    value={actionDispId}
                    onChange={(e) => {
                      const val = e.target.value ? Number(e.target.value) : '';
                      setActionDispId(val);
                      const found = allDispositions.find((d) => d.id === val);
                      if (found?.suggestedAccountStatus) setActionStatus(found.suggestedAccountStatus);
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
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
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Estado Resultante del Caso</label>
                  <select
                    value={actionStatus}
                    onChange={(e) => setActionStatus(Number(e.target.value) as PortfolioAccountStatus)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {Object.entries(PORTFOLIO_ACCOUNT_STATUS_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>

                {(selectedDisposition?.requiresCallbackDate || actionCallback !== '') && (
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Fecha y Hora de Callback (se agenda en Mi Día) *
                    </label>
                    <input
                      type="datetime-local"
                      value={actionCallback}
                      onChange={(e) => setActionCallback(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                )}

                {(selectedDisposition?.requiresPromiseAmountAndDate ||
                  actionStatus === PortfolioAccountStatus.PromiseToPay) && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Monto Prometido *</label>
                      <input
                        type="number"
                        value={actionPromiseAmount}
                        onChange={(e) => setActionPromiseAmount(e.target.value)}
                        placeholder="0.00"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Fecha de Promesa *</label>
                      <input
                        type="date"
                        value={actionPromiseDate}
                        onChange={(e) => setActionPromiseDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                  </>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Observación / Nota de Gestión *{' '}
                  {actionStatus === PortfolioAccountStatus.RefusedToPay && (
                    <span className="text-rose-600 dark:text-rose-400">(Obligatorio: se escalará a bandeja del Supervisor)</span>
                  )}
                </label>
                <textarea
                  rows={3}
                  value={actionNotes}
                  onChange={(e) => setActionNotes(e.target.value)}
                  placeholder="Resume la conversación, acuerdos, objeciones o datos relevantes..."
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setActionCallback(new Date(Date.now() + 86_400_000).toISOString().slice(0, 16))}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#2583EB] dark:text-slate-400 dark:hover:text-[#60A5FA] cursor-pointer"
                >
                  <Clock className="h-3.5 w-3.5" /> + Programar Callback para mañana
                </button>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!actionNotes.trim() || logActionMutation.isPending || (isContactBlocked && !overrideContactLimit)}
                    onClick={() => {
                      setGoNextAfterSave(false);
                      logActionMutation.mutate();
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Send className="h-4 w-4" /> Guardar Gestión
                  </button>
                  <button
                    type="button"
                    disabled={!actionNotes.trim() || logActionMutation.isPending || (isContactBlocked && !overrideContactLimit)}
                    onClick={() => {
                      setGoNextAfterSave(true);
                      logActionMutation.mutate();
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#2583EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d6fd1] disabled:opacity-50 cursor-pointer"
                  >
                    <FastForward className="h-4 w-4" /> Guardar y Siguiente Caso
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 border-l-4 border-l-amber-500 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                Los pagos registrados por agentes entran en estado <strong>REPORTADO</strong> y suman a la recuperación real únicamente cuando el <strong>Supervisor</strong> o la carga bancaria los concilian.
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Monto Pagado *</label>
                  <input
                    type="number"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Fecha del Pago</label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Medio / Canal</label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(Number(e.target.value) as PaymentMethod)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Número de Referencia / Voucher</label>
                  <input
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="Ej. TRF-884422"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Comprobante (imagen / PDF)</label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-600 hover:border-[#2583EB] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300">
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
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Notas del Comprobante</label>
                <textarea
                  rows={2}
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!payAmount || Number(payAmount) <= 0 || reportPaymentMutation.isPending}
                  onClick={() => reportPaymentMutation.mutate()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2583EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d6fd1] disabled:opacity-50 cursor-pointer"
                >
                  <DollarSign className="h-4 w-4" /> Registrar Pago Reportado
                </button>
              </div>
            </div>
          )}

          {client.cardLeads.length > 0 && (
            <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Oportunidades de Tarjeta ({client.cardLeads.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {client.cardLeads.map((l) => (
                  <Link
                    key={l.id}
                    to="/card-sales"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs hover:border-[#2583EB] dark:border-slate-800 dark:bg-slate-950"
                  >
                    <CreditCard className="h-3.5 w-3.5 text-[#2583EB]" />
                    <span className="font-semibold text-slate-900 dark:text-white">{l.cardCatalogName ?? 'Tarjeta Preaprobada'}</span>
                    <span className="rounded bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {CARD_LEAD_STAGE_LABELS[l.stage]}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Total Gestiones</p>
            <p className="text-lg font-bold text-slate-900 dark:text-white">{client.totalInteractions}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Contactos Efectivos</p>
            <p className="text-lg font-bold text-slate-900 dark:text-white">{client.effectiveContactsCount}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Promesas Previas</p>
            <p className="text-lg font-bold text-slate-900 dark:text-white">{client.previousPromisesCount}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Promesas Rotas</p>
            <p className={`text-lg font-bold ${client.brokenPromisesCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
              {client.brokenPromisesCount}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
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
                className="rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <select
              value={intChannel}
              onChange={(e) => {
                setIntChannel(e.target.value ? (Number(e.target.value) as CollectionChannel) : '');
                setIntPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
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
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="">Todas las tipificaciones</option>
              {allDispositions.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
            <select
              value={intSortBy}
              onChange={(e) => setIntSortBy(e.target.value as 'date' | 'amount' | 'callback')}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="date">Ordenar: Fecha</option>
              <option value="amount">Ordenar: Monto Promesa</option>
              <option value="callback">Ordenar: Callback</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
            <thead className="bg-slate-50 text-slate-500 dark:bg-slate-950 dark:text-slate-400">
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
            <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
              {(interactionsPage?.items ?? []).map((item) => (
                <tr
                  key={item.id}
                  onClick={() => setSelectedInteraction(item)}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition"
                >
                  <td className="px-3 py-2.5 whitespace-nowrap text-slate-700 dark:text-slate-200">{formatDateTime(item.actionDate)}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">{item.agentName}</td>
                  <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">{COLLECTION_CHANNEL_LABELS[item.channel]}</td>
                  <td className="px-3 py-2.5 font-mono text-slate-600 dark:text-slate-300">{item.phoneUsed ?? '—'}</td>
                  <td className="px-3 py-2.5">
                    {item.phoneStatusAtAction ? (
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${phoneStatusBadgeClass(item.phoneStatusAtAction)}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${phoneStatusDotClass(item.phoneStatusAtAction)}`} />
                        {PHONE_STATUS_LABELS[item.phoneStatusAtAction]}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{item.dispositionName ?? 'Gestión general'}</p>
                    {item.dispositionCategoryName && (
                      <p className="text-[10px] text-slate-500">{item.dispositionCategoryName}</p>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {PORTFOLIO_ACCOUNT_STATUS_LABELS[item.resultingStatus]}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-slate-900 dark:text-slate-100">
                    {item.promisedAmount ? formatCurrency(item.promisedAmount) : '—'}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                    {item.callbackScheduledAt ? formatDateTime(item.callbackScheduledAt) : '—'}
                  </td>
                  <td className="px-3 py-2.5 max-w-[220px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-slate-600 dark:text-slate-300">{item.notes}</span>
                      <Eye className="h-3.5 w-3.5 shrink-0 text-slate-400" />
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
              className="rounded-lg border border-slate-200 px-3 py-1 text-xs disabled:opacity-40 dark:border-slate-700 cursor-pointer"
            >
              Anterior
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400">Página {intPage} de {totalIntPages}</span>
            <button
              type="button"
              disabled={intPage >= totalIntPages}
              onClick={() => setIntPage((p) => p + 1)}
              className="rounded-lg border border-slate-200 px-3 py-1 text-xs disabled:opacity-40 dark:border-slate-700 cursor-pointer"
            >
              Siguiente
            </button>
          </div>
        )}
      </div>

      {selectedInteraction && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Detalle de Gestión #{selectedInteraction.id}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {formatDateTime(selectedInteraction.actionDate)} · Cuenta {selectedInteraction.externalAccountNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInteraction(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 flex-1 space-y-4 overflow-y-auto text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Agente</p>
                  <p className="font-semibold text-slate-900 dark:text-white">{selectedInteraction.agentName}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Canal / Teléfono</p>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {COLLECTION_CHANNEL_LABELS[selectedInteraction.channel]} · {selectedInteraction.phoneUsed ?? '—'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Tipificación</p>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {selectedInteraction.dispositionCategoryName ? `${selectedInteraction.dispositionCategoryName} → ` : ''}
                    {selectedInteraction.dispositionName ?? 'General'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Estado Resultante</p>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {PORTFOLIO_ACCOUNT_STATUS_LABELS[selectedInteraction.resultingStatus]}
                  </p>
                </div>
              </div>
              {selectedInteraction.promisedAmount && (
                <div className="rounded-xl border border-slate-200 border-l-4 border-l-emerald-500 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Promesa Registrada</p>
                  <p className="text-base font-bold text-slate-900 dark:text-white">
                    {formatCurrency(selectedInteraction.promisedAmount)} — {selectedInteraction.promiseDate ? formatDate(selectedInteraction.promiseDate) : '—'}
                  </p>
                </div>
              )}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Observación Completa</p>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">{selectedInteraction.notes}</p>
              </div>
              {(selectedInteraction.callDurationSeconds || selectedInteraction.recordingUrl) && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Telefonía / Grabación {selectedInteraction.callDurationSeconds ? `(${selectedInteraction.callDurationSeconds}s)` : ''}
                  </p>
                  {selectedInteraction.recordingUrl && (
                    <audio controls src={selectedInteraction.recordingUrl} className="w-full" />
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
