import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { ApiError, USE_MOCK, getSite, login, type SiteInfo } from '../api';
import { BrandMark } from '../components/BrandMark';
import { ErrorBanner } from '../components/ErrorBanner';
import { GateScene } from '../components/GateScene';
import { LanguageToggle } from '../components/LanguageToggle';
import { useI18n } from '../i18n/I18nContext';
import { formatWibDateTime } from '../utils/format';

export function StaffLoginPage() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();

  const [site, setSite] = useState<SiteInfo | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPwd, setShowPwd] = useState(false);

  useEffect(() => {
    getSite()
      .then(setSite)
      .catch(() => {
        // Non-blocking fallback to default title
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { user } = await login(username, password);
      if (user.role === 'admin') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/staff/scan', { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.error === 'bad_credentials') {
          setError(t.auth.badCredentials);
        } else if (err.error === 'locked') {
          const timeText = err.lockedUntil
            ? formatWibDateTime(err.lockedUntil, lang)
            : '—';
          setError(t.auth.lockedMessage.replace('{time}', timeText));
        } else if (err.error === 'rate_limited') {
          setError(t.auth.rateLimited);
        } else {
          setError(err.message);
        }
      } else {
        setError(err instanceof Error ? err.message : t.auth.badCredentials);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-stone-50">
      {/* Brand panel with the gate scene (wide screens only) */}
      <div className="relative hidden lg:flex flex-[1_1_560px] flex-col justify-between overflow-hidden p-14 text-white bg-[linear-gradient(160deg,#052E16_0%,#064E3B_45%,#0F3D3A_75%,#0C4A6E_100%)]">
        <div aria-hidden="true" className="absolute -right-[120px] -top-[120px] h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(74,222,128,.35),rgba(74,222,128,0)_70%)]" />
        <div aria-hidden="true" className="absolute -left-20 -bottom-[140px] h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(56,189,248,.3),rgba(56,189,248,0)_70%)]" />
        <div className="relative">
          <BrandMark siteName={site?.siteName ?? t.common.appName} logoUrl={site?.logoUrl} tone="light" />
        </div>
        <div className="relative max-w-[460px]">
          <div className="text-sm font-bold uppercase tracking-[.1em] text-[#86EFAC]">{t.auth.heroKicker}</div>
          <h1 className="mt-2.5 mb-3.5 text-[2.75rem] font-bold leading-[1.1] tracking-tight">{t.auth.heroTitle}</h1>
          <p className="text-[1.0625rem] leading-relaxed text-[#CFE8DD]">{t.auth.heroBody}</p>
        </div>
        <GateScene />
      </div>

      {/* Compact header on phones and small screens */}
      <header className="lg:hidden phone-head px-4 py-3 flex items-center justify-between gap-3">
        <BrandMark siteName={site?.siteName ?? t.common.appName} logoUrl={site?.logoUrl} tone="light" />
      </header>

      <main className="flex-[1_1_440px] flex items-center justify-center px-5 py-10 sm:p-10 bg-[linear-gradient(160deg,#F0FDF4_0%,#FFFFFF_50%,#F0F9FF_100%)]">
        <form onSubmit={handleSubmit} className="w-full max-w-[380px] flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[1.75rem] font-bold text-stone-900">{t.auth.loginTitle}</h2>
            <LanguageToggle />
          </div>
          <p className="-mt-1.5 mb-1.5 text-[0.9375rem] text-stone-600">{t.auth.loginSubtitle}</p>

          <label htmlFor="login-username" className="flex flex-col gap-1.5 text-[0.8125rem] font-semibold text-stone-700">
            {t.auth.usernameLabel}
            <input
              id="login-username"
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="h-[50px] w-full rounded-[10px] border border-stone-200 bg-white px-3 text-base font-normal text-stone-900 focus:outline-none focus:border-brand"
            />
          </label>

          <label htmlFor="login-password" className="flex flex-col gap-1.5 text-[0.8125rem] font-semibold text-stone-700">
            {t.auth.passwordLabel}
            <span className="relative">
              <input
                id="login-password"
                name="password"
                type={showPwd ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-[50px] w-full rounded-[10px] border border-stone-200 bg-white pl-3 pr-12 text-base font-normal text-stone-900 focus:outline-none focus:border-brand"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                aria-label={showPwd ? t.auth.hidePassword : t.auth.showPassword}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100"
              >
                {showPwd ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
              </button>
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 h-[52px] rounded-[10px] bg-brand hover:bg-brand-hover text-base font-semibold text-white disabled:opacity-60"
          >
            {submitting ? t.auth.signingIn : t.auth.signIn}
          </button>

          {error && <ErrorBanner message={error} />}

          {USE_MOCK && (
            <div className="rounded-xl bg-white border border-stone-200 px-3.5 py-2.5 text-xs text-stone-600 space-y-1">
              <div className="font-semibold text-stone-700">{t.auth.demoHintTitle}</div>
              <div className="font-mono">admin / admin123 · operator / operator123</div>
            </div>
          )}

          <Link to="/" className="self-center text-sm font-semibold text-brand hover:underline">
            ← {t.auth.backToVisitor}
          </Link>
        </form>
      </main>
    </div>
  );
}
