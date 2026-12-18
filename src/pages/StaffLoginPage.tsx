import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { ApiError, USE_MOCK, getSite, login, type SiteInfo } from '../api';
import { BrandMark } from '../components/BrandMark';
import { ErrorBanner } from '../components/ErrorBanner';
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
    <div className="min-h-screen bg-stone-100 flex flex-col">
      <header className="bg-white border-b border-stone-200 px-4 sm:px-6 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          <BrandMark siteName={site?.siteName ?? t.common.appName} logoUrl={site?.logoUrl} />
          <LanguageToggle />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-4">
          <div className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
            <div className="space-y-1.5">
              <div className="h-10 w-10 rounded-xl bg-brand-soft text-brand flex items-center justify-center mb-3">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <h1 className="text-xl font-bold text-stone-900">{t.auth.loginTitle}</h1>
              <p className="text-sm text-stone-600">{t.auth.loginSubtitle}</p>
            </div>

            {error && <ErrorBanner message={error} />}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-username"
                  className="block text-sm font-semibold text-stone-800 mb-1.5"
                >
                  {t.auth.usernameLabel}
                </label>
                <input
                  id="login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-brand"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-sm font-semibold text-stone-800 mb-1.5"
                >
                  {t.auth.passwordLabel}
                </label>
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-brand"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] rounded-xl bg-brand hover:bg-brand-hover px-4 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60"
              >
                {submitting ? t.auth.signingIn : t.auth.signIn}
              </button>
            </form>

            {USE_MOCK && (
              <div className="rounded-xl bg-stone-50 border border-stone-200 px-3.5 py-2.5 text-xs text-stone-600 space-y-1">
                <div className="font-semibold text-stone-700">{t.auth.demoHintTitle}</div>
                <div className="font-mono">
                  admin / admin123 · operator / operator123
                </div>
              </div>
            )}
          </div>

          <div className="text-center">
            <Link
              to="/"
              className="text-xs font-medium text-stone-600 hover:text-stone-900 underline underline-offset-2"
            >
              {t.auth.backToVisitor}
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
