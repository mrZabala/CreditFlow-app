import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, CreditCard, ShieldCheck, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { enterpriseApi } from '@/features/enterprise/api';
import { PAYMENT_METHOD_LABELS, PaymentMethod } from '@/types/enums';
import { formatCurrency, formatDate } from '@/utils/formatters';

export function DebtorPortalPage() {
  const { token = '' } = useParams();
  const { data, isLoading, error } = useQuery({
    queryKey: ['public-portal', token],
    queryFn: () => enterpriseApi.getPublicPortal(token),
    enabled: Boolean(token),
    retry: false,
  });

  const [mode, setMode] = useState<'online' | 'receipt'>('online');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>(PaymentMethod.Transfer);
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState('');
  const [fileBase64, setFileBase64] = useState('');
  const [receipt, setReceipt] = useState<string | null>(null);
  const [onlineConfirmation, setOnlineConfirmation] = useState<{
    receiptNumber: string;
    authorizationCode: string;
    gateway: string;
    remainingBalance: number;
  } | null>(null);

  // Online card checkout fields
  const [cardholderName, setCardholderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiryMonth, setExpiryMonth] = useState('');
  const [expiryYear, setExpiryYear] = useState('');
  const [cvv, setCvv] = useState('');
  const [gateway, setGateway] = useState('Azul');

  const onlineCheckoutMutation = useMutation({
    mutationFn: () =>
      enterpriseApi.checkoutPublicPortalOnline(token, {
        amount: Number(amount),
        cardholderName: cardholderName.trim(),
        cardNumber: cardNumber.replace(/\s+/g, ''),
        expiryMonth: expiryMonth.trim(),
        expiryYear: expiryYear.trim(),
        cvv: cvv.trim(),
        gateway,
      }),
    onSuccess: (res) => {
      setOnlineConfirmation({
        receiptNumber: res.receiptNumber,
        authorizationCode: res.authorizationCode,
        gateway: res.gateway,
        remainingBalance: res.remainingBalance,
      });
      toast.success('¡Pago aprobado y conciliado al instante!');
    },
    onError: (err: any) => toast.error(err?.message || 'No se pudo procesar el pago con tarjeta.'),
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      enterpriseApi.submitPublicPortalPayment(token, {
        amount: Number(amount),
        paymentMethod: method,
        referenceNumber: reference.trim(),
        evidenceFileName: fileName || undefined,
        evidenceContentType: fileType || undefined,
        evidenceDataBase64: fileBase64 || undefined,
        notes: notes.trim() || undefined,
      }),
    onSuccess: (res) => {
      setReceipt(res.receiptNumber);
      toast.success('Comprobante enviado correctamente.');
    },
    onError: (err: Error) => toast.error(err.message || 'No se pudo enviar el comprobante.'),
  });

  const handleFile = (file: File | null) => {
    if (!file) return;
    if (file.size > 4_500_000) {
      toast.error('Archivo demasiado grande (máximo 4.5 MB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result ?? '');
      setFileName(file.name);
      setFileType(file.type || 'application/octet-stream');
      setFileBase64(raw.includes(',') ? (raw.split(',')[1] ?? '') : raw);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="min-h-screen bg-[#0B1120] px-4 py-10 text-slate-100">
      <div className="mx-auto max-w-xl rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl sm:p-8">
        <div className="mb-6 flex items-center gap-3 border-b border-slate-800 pb-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2583EB]/20 text-[#60A5FA]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Portal de Autopago Seguro</h1>
            <p className="text-xs text-slate-400">CreditFlow · Registro directo de comprobante bancario</p>
          </div>
        </div>

        {isLoading ? (
          <p className="py-10 text-center text-sm text-slate-400">Validando enlace seguro...</p>
        ) : error || !data ? (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-center text-sm text-rose-300">
            Este enlace de pago no es válido o ha expirado. Solicita un nuevo enlace a tu asesor.
          </div>
        ) : onlineConfirmation ? (
          <div className="space-y-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
            <h2 className="text-lg font-bold text-white">¡Pago Aprobado y Conciliado!</h2>
            <p className="text-sm text-emerald-200">
              Recibo: <strong className="font-mono">{onlineConfirmation.receiptNumber}</strong> · Autorización:{' '}
              <strong className="font-mono">{onlineConfirmation.authorizationCode}</strong>
            </p>
            <p className="text-xs text-slate-300">
              Procesado vía <strong>{onlineConfirmation.gateway}</strong> en estado{' '}
              <strong className="text-emerald-400">CONCILIADO</strong>. Saldo restante:{' '}
              <strong>{formatCurrency(onlineConfirmation.remainingBalance, data.currency)}</strong>.
            </p>
          </div>
        ) : receipt ? (
          <div className="space-y-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
            <h2 className="text-lg font-bold text-white">¡Comprobante Recibido!</h2>
            <p className="text-sm text-emerald-200">
              Número de recibo: <strong className="font-mono">{receipt}</strong>
            </p>
            <p className="text-xs text-slate-300">
              Tu pago quedó registrado en estado <strong>REPORTADO</strong> y será validado con el banco en breve.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">Titular</span>
                <span className="font-semibold text-white">{data.maskedDebtorName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Entidad / Cuenta</span>
                <span className="font-semibold text-white">
                  {data.bankName} · {data.maskedAccountNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Saldo Pendiente</span>
                <span className="font-bold text-white">{formatCurrency(data.remainingBalance, data.currency)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-800 pt-2">
                <span className="text-emerald-400 font-semibold">Oferta Pago Único (con descuento)</span>
                <button
                  type="button"
                  onClick={() => setAmount(String(data.singlePaymentOfferAmount))}
                  className="font-bold text-emerald-400 hover:underline cursor-pointer"
                >
                  {formatCurrency(data.singlePaymentOfferAmount, data.currency)} (usar)
                </button>
              </div>
              <p className="text-[11px] text-slate-500">Enlace válido hasta {formatDate(data.expiresAt)}</p>
            </div>

            {/* Payment Mode Switcher */}
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-950 p-1.5 border border-slate-800">
              <button
                type="button"
                onClick={() => setMode('online')}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold cursor-pointer transition ${
                  mode === 'online' ? 'bg-[#2583EB] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <CreditCard className="h-4 w-4" /> Pago Online con Tarjeta
              </button>
              <button
                type="button"
                onClick={() => setMode('receipt')}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold cursor-pointer transition ${
                  mode === 'receipt' ? 'bg-[#2583EB] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Upload className="h-4 w-4" /> Subir Comprobante Bancario
              </button>
            </div>

            {mode === 'online' ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-400">Monto a Pagar *</label>
                    <input
                      type="number"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder={String(data.singlePaymentOfferAmount)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-400">Pasarela</label>
                    <select
                      value={gateway}
                      onChange={(e) => setGateway(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                    >
                      <option value="Azul">Azul (Banco Popular)</option>
                      <option value="CardNET">CardNET RD</option>
                      <option value="Stripe">Stripe</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-400">Nombre en la Tarjeta *</label>
                  <input
                    type="text"
                    value={cardholderName}
                    onChange={(e) => setCardholderName(e.target.value)}
                    placeholder="NOMBRE APELLIDO"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-400">Número de Tarjeta *</label>
                  <input
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    placeholder="4532 •••• •••• ••••"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white font-mono"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-400">Mes (MM) *</label>
                    <input
                      type="text"
                      maxLength={2}
                      value={expiryMonth}
                      onChange={(e) => setExpiryMonth(e.target.value)}
                      placeholder="12"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-400">Año (YY) *</label>
                    <input
                      type="text"
                      maxLength={4}
                      value={expiryYear}
                      onChange={(e) => setExpiryYear(e.target.value)}
                      placeholder="28"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-400">CVV *</label>
                    <input
                      type="password"
                      maxLength={4}
                      value={cvv}
                      onChange={(e) => setCvv(e.target.value)}
                      placeholder="•••"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={
                    !amount ||
                    !cardholderName.trim() ||
                    !cardNumber.trim() ||
                    !expiryMonth.trim() ||
                    !expiryYear.trim() ||
                    !cvv.trim() ||
                    onlineCheckoutMutation.isPending
                  }
                  onClick={() => onlineCheckoutMutation.mutate()}
                  className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
                >
                  {onlineCheckoutMutation.isPending ? 'Procesando pago...' : 'Pagar y Conciliar al Instante'}
                </button>
              </div>
            ) : (
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-400">Monto Transferido / Pagado *</label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={String(data.singlePaymentOfferAmount)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-400">Medio de Pago</label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(Number(e.target.value) as PaymentMethod)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                  >
                    {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-400">Número de Referencia *</label>
                  <input
                    type="text"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="Ej. TRF-998812"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-400">Foto / PDF del Comprobante</label>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-slate-300 hover:border-[#2583EB]">
                  <Upload className="h-4 w-4 text-[#2583EB]" />
                  <span className="truncate">{fileName || 'Subir comprobante bancario...'}</span>
                  <input type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => handleFile(e.target.files?.[0] ?? null)} />
                </label>
              </div>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Comentario adicional (opcional)"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white"
              />
              <button
                type="button"
                disabled={!amount || !reference.trim() || submitMutation.isPending}
                onClick={() => submitMutation.mutate()}
                className="w-full rounded-xl bg-[#2583EB] py-3 text-sm font-bold text-white hover:bg-[#1d6fd1] disabled:opacity-50 cursor-pointer"
              >
                Enviar Comprobante de Pago
              </button>
            </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
