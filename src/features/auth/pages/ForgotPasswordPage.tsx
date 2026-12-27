import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, MailCheck } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/axios';
import { Button } from '@/components/common/Button';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiClient.post('/auth/forgot-password', { email: email.trim() });
      setSent(true);
      toast.success('Solicitud procesada. Revisa tu correo electrónico.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'No se pudo procesar la solicitud.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-xl dark:border-slate-800 dark:bg-slate-900 space-y-6">
        <div className="space-y-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-100 text-[#2583EB] dark:bg-sky-500/20">
            {sent ? <MailCheck className="h-6 w-6" /> : <KeyRound className="h-6 w-6" />}
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Recuperar contraseña</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Ingresa tu correo corporativo y te enviaremos un código temporal válido por 2 horas.
          </p>
        </div>

        {sent ? (
          <div className="space-y-4 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Si <strong>{email}</strong> está registrado, recibirás tu código de recuperación.
            </p>
            <Link
              to="/reset-password"
              className="inline-flex w-full justify-center rounded-xl bg-[#2583EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1d6fd1]"
            >
              Ya tengo mi código → Restablecer
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Correo electrónico
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="usuario@empresa.com"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <Button type="submit" isLoading={loading} className="w-full">
              Enviar instrucciones
            </Button>
          </form>
        )}

        <div className="text-center">
          <Link to="/login" className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#2583EB]">
            <ArrowLeft className="h-3.5 w-3.5" /> Volver a iniciar sesión
          </Link>
        </div>
      </div>
    </div>
  );
}
