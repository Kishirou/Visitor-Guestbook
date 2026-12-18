import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  ClipboardList,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  QrCode,
  Settings as SettingsIcon,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  ApiError,
  changePassword,
  getMe,
  getSettings,
  getSite,
  listInvitations,
  logout,
  type SiteInfo,
  type User,
} from '../api';
import { useI18n } from '../i18n/I18nContext';
import { BrandMark } from './BrandMark';
import { ErrorBanner } from './ErrorBanner';
import { LanguageToggle } from './LanguageToggle';
import { LoadingState } from './LoadingState';
import { useToast } from './ToastContext';

interface StaffContextValue {
  user: User;
  site: SiteInfo;
  operatorsCanInvite: boolean;
  refreshSite: () => Promise<void>;
  handleStaffError: (err: unknown) => string;
}

const StaffContext = createContext<StaffContextValue | null>(null);

export function useStaff(): StaffContextValue {
  const ctx = useContext(StaffContext);
  if (!ctx) {
    throw new Error('useStaff must be used inside StaffLayout');
  }
  return ctx;
}

export function StaffLayout({ requireAdminRole = false }: { requireAdminRole?: boolean }) {
  const { t } = useI18n();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [user, setUser] = useState<User | null>(null);
  const [site, setSite] = useState<SiteInfo | null>(null);
  const [operatorsCanInvite, setOperatorsCanInvite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Change password modal state
  const [pwdOpen, setPwdOpen] = useState(false);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);

  const loadSession = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [meRes, siteRes] = await Promise.all([getMe(), getSite()]);
      setUser(meRes.user);
      setSite(siteRes);

      if (meRes.user.role === 'admin') {
        try {
          const settingsRes = await getSettings();
          setOperatorsCanInvite(settingsRes.operatorsCanInvite);
        } catch {
          setOperatorsCanInvite(false);
        }
      } else {
        try {
          await listInvitations({ page: 1, pageSize: 1 });
          setOperatorsCanInvite(true);
        } catch {
          setOperatorsCanInvite(false);
        }
      }

      if (requireAdminRole && meRes.user.role !== 'admin') {
        navigate('/staff/scan', { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        navigate('/staff/login', { replace: true });
        return;
      }
      setError(err instanceof Error ? err.message : t.common.loading);
    } finally {
      setLoading(false);
    }
  }, [navigate, requireAdminRole, t.common.loading]);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  const refreshSite = useCallback(async () => {
    try {
      const nextSite = await getSite();
      setSite(nextSite);
      if (user?.role === 'admin') {
        const s = await getSettings();
        setOperatorsCanInvite(s.operatorsCanInvite);
      }
    } catch {
      // Ignore refresh failure
    }
  }, [user?.role]);

  const handleStaffError = useCallback(
    (err: unknown): string => {
      if (err instanceof ApiError && err.status === 401) {
        navigate('/staff/login', { replace: true });
        return err.message;
      }
      if (err instanceof Error) return err.message;
      return 'Error';
    },
    [navigate]
  );

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      navigate('/staff/login', { replace: true });
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    if (newPwd.length < 8) {
      setPwdError(t.auth.passwordMinHint);
      return;
    }
    setPwdSaving(true);
    try {
      await changePassword(currentPwd, newPwd);
      showToast(t.auth.passwordChanged, 'success');
      setPwdOpen(false);
      setCurrentPwd('');
      setNewPwd('');
    } catch (err) {
      if (err instanceof ApiError && err.error === 'bad_credentials') {
        setPwdError(t.auth.badCredentials);
      } else {
        setPwdError(handleStaffError(err));
      }
    } finally {
      setPwdSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-stone-50 p-6 max-w-5xl mx-auto">
        <LoadingState rows={6} />
      </div>
    );
  }

  if (error || !user || !site) {
    return (
      <div className="min-h-screen bg-stone-50 p-6 max-w-xl mx-auto pt-16">
        <ErrorBanner
          message={error ?? 'Session unavailable'}
          onRetry={() => void loadSession()}
        />
      </div>
    );
  }

  const isAdmin = user.role === 'admin';

  const adminNav = [
    { to: '/admin', end: true, label: t.nav.dashboard, icon: LayoutDashboard },
    { to: '/admin/visits', end: false, label: t.nav.visits, icon: ClipboardList },
    { to: '/admin/invitations', end: false, label: t.nav.invitations, icon: Mail },
    { to: '/admin/users', end: false, label: t.nav.users, icon: Users },
    { to: '/admin/settings', end: false, label: t.nav.settings, icon: SettingsIcon },
  ];

  const operatorNav = [
    { to: '/staff/scan', end: false, label: t.nav.scan, icon: QrCode },
    { to: '/staff/walk-in', end: false, label: t.nav.walkin, icon: UserPlus },
    { to: '/staff/today', end: false, label: t.nav.today, icon: CalendarCheck },
    ...(!isAdmin && operatorsCanInvite
      ? [{ to: '/admin/invitations', end: false, label: t.nav.invitations, icon: Mail }]
      : []),
  ];

  const renderNavLinks = (onSelect?: () => void) => (
    <div className="space-y-6">
      {isAdmin && (
        <div>
          <ul className="space-y-1">
            {adminNav.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onSelect}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-brand text-white'
                          : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div>
        {isAdmin && (
          <div className="px-3 mb-2 text-xs font-semibold text-stone-400">
            Resepsionis / Desk
          </div>
        )}
        <ul className="space-y-1">
          {operatorNav.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={onSelect}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-brand text-white'
                        : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );

  return (
    <StaffContext.Provider
      value={{ user, site, operatorsCanInvite, refreshSite, handleStaffError }}
    >
      <div className="min-h-screen flex flex-col bg-stone-50 text-stone-900">
        {/* Top bar */}
        <header className="sticky top-0 z-30 h-14 border-b border-stone-200 bg-white px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t.nav.openMenu}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-stone-200 text-stone-700 hover:bg-stone-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to={isAdmin ? '/admin' : '/staff/scan'} className="min-w-0">
              <BrandMark siteName={site.siteName} logoUrl={site.logoUrl} />
            </Link>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <div className="hidden sm:flex items-center gap-2 text-sm text-stone-600">
              <span className="font-semibold text-stone-900 whitespace-nowrap">
                {user.name}
              </span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">{t.roles[user.role]}</span>
            </div>

            <LanguageToggle />

            <button
              type="button"
              onClick={() => setPwdOpen(true)}
              aria-label={t.auth.changePassword}
              title={t.auth.changePassword}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100 hover:text-stone-900 transition-colors"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.auth.logout}</span>
            </button>
          </div>
        </header>

        <div className="flex flex-1 min-h-0">
          {/* Desktop sidebar */}
          <aside className="hidden lg:block w-60 shrink-0 border-r border-stone-200 bg-white p-4">
            <nav aria-label="Staff navigation">{renderNavLinks()}</nav>
          </aside>

          {/* Mobile sidebar drawer */}
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-40 lg:hidden flex">
              <div
                className="fixed inset-0 bg-stone-900/40"
                onClick={() => setMobileMenuOpen(false)}
                aria-hidden="true"
              />
              <aside className="relative z-50 w-64 max-w-[80vw] bg-white h-full border-r border-stone-200 p-4 flex flex-col">
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-stone-200">
                  <div className="text-sm">
                    <div className="font-semibold text-stone-900">{user.name}</div>
                    <div className="text-xs text-stone-500">{t.roles[user.role]}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label={t.common.close}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-stone-600 hover:bg-stone-100"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <nav aria-label="Staff mobile navigation" className="flex-1 overflow-y-auto">
                  {renderNavLinks(() => setMobileMenuOpen(false))}
                </nav>
              </aside>
            </div>
          )}

          {/* Main content */}
          <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl">
            <Outlet />
          </main>
        </div>

        {/* Change password modal */}
        {pwdOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="change-pwd-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4"
          >
            <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <h2 id="change-pwd-title" className="text-lg font-bold text-stone-900">
                  {t.auth.changePassword}
                </h2>
                <button
                  type="button"
                  onClick={() => setPwdOpen(false)}
                  aria-label={t.common.close}
                  className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                {pwdError && <ErrorBanner message={pwdError} />}
                <div>
                  <label
                    htmlFor="staff-current-pwd"
                    className="block text-sm font-medium text-stone-700 mb-1"
                  >
                    {t.auth.currentPassword}
                  </label>
                  <input
                    id="staff-current-pwd"
                    type="password"
                    required
                    value={currentPwd}
                    onChange={(e) => setCurrentPwd(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label
                    htmlFor="staff-new-pwd"
                    className="block text-sm font-medium text-stone-700 mb-1"
                  >
                    {t.auth.newPassword}
                  </label>
                  <input
                    id="staff-new-pwd"
                    type="password"
                    required
                    minLength={8}
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-brand"
                  />
                  <p className="mt-1 text-xs text-stone-500">{t.auth.passwordMinHint}</p>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setPwdOpen(false)}
                    className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={pwdSaving}
                    className="rounded-xl bg-brand hover:bg-brand-hover px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {pwdSaving ? t.common.saving : t.common.save}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </StaffContext.Provider>
  );
}
