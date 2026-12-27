import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Eye, EyeOff, Lock, ShieldCheck, User } from 'lucide-react';
import { toast } from 'sonner';
import { env } from '@/config/env';
import { getDefaultRouteForRole } from '@/config/permissions';
import { isApiError } from '@/lib/errorNormalizer';
import { Button } from '@/components/common/Button';
import { CreditFlowLogo } from '@/components/common/CreditFlowLogo';
import { FormField, Input } from '@/components/forms/FormFields';
import { useAuth } from '@/features/auth/AuthContext';
import { loginSchema, type LoginFormValues } from '@/features/auth/schemas';

export function LoginPage() {
  const { login, isAuthenticated, user: currentUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const explicitRedirect = searchParams.get('redirect');
  const safeExplicitRedirect =
    explicitRedirect && explicitRedirect.startsWith('/') && explicitRedirect !== '/login'
      ? explicitRedirect
      : null;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { usernameOrEmail: '', password: '' },
  });

  if (isAuthenticated) {
    return <Navigate to={safeExplicitRedirect ?? getDefaultRouteForRole(currentUser)} replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const user = await login(values);
      toast.success(`Bienvenido, ${user.fullName}`);
      navigate(safeExplicitRedirect ?? getDefaultRouteForRole(user), { replace: true });
    } catch (error) {
      const message = isApiError(error)
        ? error.message
        : 'No se pudo iniciar sesión. Intenta nuevamente.';
      setServerError(message);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2 bg-[#F8FAFC] dark:bg-[#0B1120]">
      {/* Left Brand Panel — Solid Corporate Navy (#092B59) with discreet abstract financial visual */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-b from-[#092B59] to-[#072247] p-12 xl:p-16 text-white lg:flex">
        {/* Subtle geometric grid & abstract financial trajectory */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14]"
          viewBox="0 0 800 900"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <pattern id="cf-grid" width="56" height="56" patternUnits="userSpaceOnUse">
              <path d="M 56 0 L 0 0 0 56" fill="none" stroke="#60A5FA" strokeWidth="0.6" />
            </pattern>
            <linearGradient id="cf-curve-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2583EB" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#092B59" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width="800" height="900" fill="url(#cf-grid)" />
          {/* Discreet ascending financial bars */}
          <rect x="420" y="610" width="32" height="140" rx="6" fill="#2583EB" opacity="0.35" />
          <rect x="476" y="560" width="32" height="190" rx="6" fill="#2583EB" opacity="0.45" />
          <rect x="532" y="510" width="32" height="240" rx="6" fill="#2583EB" opacity="0.55" />
          <rect x="588" y="445" width="32" height="305" rx="6" fill="#60A5FA" opacity="0.55" />
          <rect x="644" y="380" width="32" height="370" rx="6" fill="#2583EB" opacity="0.7" />
          {/* Smooth performance trajectory line */}
          <path
            d="M 80 690 C 200 660, 260 580, 380 560 C 490 540, 560 440, 720 330 L 720 760 L 80 760 Z"
            fill="url(#cf-curve-fill)"
          />
          <path
            d="M 80 690 C 200 660, 260 580, 380 560 C 490 540, 560 440, 720 330"
            stroke="#60A5FA"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="380" cy="560" r="5" fill="#EAF3FC" />
          <circle cx="588" cy="430" r="5" fill="#EAF3FC" />
          <circle cx="720" cy="330" r="6" fill="#2583EB" stroke="#EAF3FC" strokeWidth="2.5" />
        </svg>

        {/* Brand Header */}
        <div className="relative z-10">
          <CreditFlowLogo variant="full" onDark />
        </div>

        {/* Concise Executive Value Proposition */}
        <div className="relative z-10 max-w-md space-y-8">
          <div className="space-y-4">
            <span className="inline-flex items-center rounded-full bg-[#124A91]/70 px-3 py-1 text-xs font-medium text-[#EAF3FC] ring-1 ring-white/10">
              Fintech Enterprise · República Dominicana
            </span>
            <h2 className="text-4xl font-extrabold leading-[1.14] tracking-tight text-white">
              Gestión crediticia y cobros con precisión bancaria.
            </h2>
            <p className="text-[15px] leading-relaxed text-blue-100/80">
              Centraliza carteras multi-entidad, metas de equipos, originación de préstamos y recuperación en una sola plataforma segura.
            </p>
          </div>

          {/* Two Minimalist Benefits */}
          <div className="space-y-4 pt-2">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#60A5FA]" />
              <div>
                <p className="text-sm font-semibold text-white">Control estricto por roles y auditoría</p>
                <p className="text-xs text-blue-200/75">
                  Perímetros aislados para Administración, Análisis de Riesgo y Gestores de Cobros.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#60A5FA]" />
              <div>
                <p className="text-sm font-semibold text-white">Carteras multi-banco y metas en vivo</p>
                <p className="text-xs text-blue-200/75">
                  Importación universal de archivos con división equitativa y seguimiento por equipo.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Minimal Footer */}
        <p className="relative z-10 text-xs text-blue-200/55">
          &copy; {new Date().getFullYear()} {env.appName} RD · Plataforma Empresarial de Gestión Crediticia
        </p>
      </div>

      {/* Right Authentication Panel — Crisp Off-White (#F8FAFC) */}
      <div className="flex items-center justify-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 lg:hidden">
            <CreditFlowLogo variant="full" />
          </div>

          <div className="space-y-2">
            <h1 className="text-[28px] font-extrabold tracking-tight text-[#092B59] dark:text-white">
              Iniciar sesión
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Ingresa tus credenciales corporativas para acceder a {env.appName}.
            </p>
          </div>

          {serverError && (
            <div
              role="alert"
              className="mt-6 rounded-[10px] border border-rose-200/80 bg-rose-50 px-4 py-3 text-sm text-[#CE1126] dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
            <FormField
              id="usernameOrEmail"
              label="Usuario o correo electrónico"
              required
              error={errors.usernameOrEmail?.message}
            >
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  id="usernameOrEmail"
                  type="text"
                  autoComplete="username"
                  placeholder="usuario@empresa.com"
                  className="h-12 pl-10"
                  hasError={Boolean(errors.usernameOrEmail)}
                  {...register('usernameOrEmail')}
                />
              </div>
            </FormField>

            <FormField
              id="password"
              label="Contraseña"
              required
              error={errors.password?.message}
            >
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••••••"
                  className="h-12 pl-10 pr-11"
                  hasError={Boolean(errors.password)}
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors duration-150 hover:text-[#092B59] dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <div className="mt-1.5 flex justify-end">
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-[#2583EB] hover:text-[#124A91] dark:text-[#60A5FA]"
                >
                  ¿Olvidaste tu contraseña?
                </Link>
              </div>
            </FormField>

            <div className="pt-1">
              <Button type="submit" size="lg" className="w-full" isLoading={isSubmitting}>
                Entrar a {env.appName}
              </Button>
            </div>
          </form>

          {/* Discreet Security & Onboarding Notice */}
          <div className="mt-8 space-y-3 border-t border-slate-200/80 pt-5 dark:border-slate-800">
            <div className="flex items-start gap-2.5 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2583EB]" />
              <p className="leading-relaxed">
                Conexión protegida mediante autenticación JWT multi-tenant. Los usuarios internos son
                administrados exclusivamente por un{' '}
                <strong className="text-slate-700 dark:text-slate-200">Administrador</strong>.
              </p>
            </div>
            <p className="text-center text-xs text-slate-500 dark:text-slate-400">
              ¿Deseas registrar una nueva empresa o financiera?{' '}
              <Link
                to="/onboard"
                className="font-semibold text-[#2583EB] hover:text-[#124A91] dark:text-[#60A5FA]"
              >
                Onboarding empresarial
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
