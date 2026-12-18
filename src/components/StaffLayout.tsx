import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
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
import { formatWibLongDate } from '../utils/format';

interface StaffContextValue {
  user: User;
  site: SiteInfo;
  operatorsCanInvite: boolean;
  refreshSite: () => Promise<void>;
  handleStaffError: (err: unknown) => string;
}

// Last session that loaded fine (name, role, site name, logo). Lets the sidebar stay up when the server is unreachable.
const SESSION_CACHE = 'gb_staff_session';
interface CachedSession { user: User; site: SiteInfo; operatorsCanInvite: boolean }
function readCachedSession(): CachedSession | null {
  try {
    const raw = localStorage.getItem(SESSION_CACHE);
    return raw ? (JSON.parse(raw) as CachedSession) : null;
  } catch {
    return null;
  }
}
function writeCachedSession(c: CachedSession | null) {
  try {
    if (c) localStorage.setItem(SESSION_CACHE, JSON.stringify(c));
    else localStorage.removeItem(SESSION_CACHE);
  } catch {
    // storage unavailable: the offline sidebar falls back to defaults
  }
}

const StaffContext = createContext<StaffContextValue | null>(null);

export function useStaff(): StaffContextValue {
  const ctx = useContext(StaffContext);
  if (!ctx) {
    throw new Error('useStaff must be used inside StaffLayout');
  }
  return ctx;
}

// Pages only admins may open. Everything else under /staff and /admin/invitations is shared with operators.
function isAdminOnlyPath(pathname: string): boolean {
  return pathname.startsWith('/admin') && !pathname.startsWith('/admin/invitations');
}

export function StaffLayout() {
  const { t, lang } = useI18n();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const [user, setUser] = useState<User | null>(null);
  const [site, setSite] = useState<SiteInfo | null>(null);
  const [operatorsCanInvite, setOperatorsCanInvite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const failedOnce = React.useRef(false);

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

      let canInvite = false;
      if (meRes.user.role === 'admin') {
        try {
          canInvite = (await getSettings()).operatorsCanInvite;
        } catch {
          canInvite = false;
        }
      } else {
        try {
          await listInvitations({ page: 1, pageSize: 1 });
          canInvite = true;
        } catch {
          canInvite = false;
        }
      }
      setOperatorsCanInvite(canInvite);
      writeCachedSession({ user: meRes.user, site: siteRes, operatorsCanInvite: canInvite });

    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        writeCachedSession(null);
        navigate('/staff/login', { replace: true });
        return;
      }
      failedOnce.current = true;
      setError(err instanceof Error ? err.message : t.common.loading);
    } finally {
      setLoading(false);
    }
  }, [navigate, t.common.loading]);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  // Operators who land on an admin-only page are sent back to the scanner.
  useEffect(() => {
    if (user && user.role !== 'admin' && isAdminOnlyPath(pathname)) {
      navigate('/staff/scan', { replace: true });
    }
  }, [user, pathname, navigate]);

  // Ripple on button presses (staff area and dialogs)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const el = target?.closest?.('main button, main a.bg-brand, .modal-panel button, .drawer-panel button') as HTMLElement | null;
      if (!el || (el as HTMLButtonElement).disabled) return;
      const rect = el.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 2;
      const dot = document.createElement('span');
      dot.className = 'gb-ripple';
      dot.style.width = dot.style.height = `${size}px`;
      dot.style.left = `${e.clientX - rect.left - size / 2}px`;
      dot.style.top = `${e.clientY - rect.top - size / 2}px`;
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
      el.style.overflow = 'hidden';
      el.appendChild(dot);
      dot.addEventListener('animationend', () => dot.remove());
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, []);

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
      writeCachedSession(null);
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

  if (loading && !user && !failedOnce.current) {
    return (
      <div className="min-h-screen bg-page p-6 max-w-5xl mx-auto">
        <LoadingState rows={6} />
      </div>
    );
  }

  // The server could not be reached: keep the sidebar and header (from the last good session, or a plain
  // fallback) and show the error in the page area, so staff can still move around and retry.
  const offline = Boolean(error) || !user || !site;
  const cached = offline ? readCachedSession() : null;
  const viewUser: User = user ?? cached?.user ?? {
    id: 0,
    name: '-',
    username: '',
    role: pathname.startsWith('/admin') && !pathname.startsWith('/admin/invitations') ? 'admin' : 'operator',
    active: true,
  };
  const viewSite: SiteInfo = site ?? cached?.site ?? { siteName: t.common.appName, logoUrl: null, hosts: [], purposes: [] };
  const viewCanInvite = user ? operatorsCanInvite : (cached?.operatorsCanInvite ?? false);

  const isAdmin = viewUser.role === 'admin';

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
    ...(!isAdmin && viewCanInvite
      ? [{ to: '/admin/invitations', end: false, label: t.nav.invitations, icon: Mail }]
      : []),
  ];

  const initials = viewUser.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

  const renderNavLinks = (onSelect?: () => void) => (
    <div className="flex flex-col gap-0.5">
      {isAdmin &&
        adminNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onSelect}
              className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      {isAdmin && (
        <div className="px-3 pt-[18px] pb-2 text-[0.6875rem] font-semibold uppercase tracking-[.08em] text-[#7FB5A0]">
          {t.nav.frontDesk}
        </div>
      )}
      {operatorNav.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onSelect}
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
          >
            <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </div>
  );

  const statusCard = (
    <div className="mt-auto rounded-xl border border-white/15 bg-white/[.08] p-3.5 text-[0.8125rem] leading-snug text-[#CFE8DD]">
      <div className="flex items-center gap-2 font-semibold text-white">
        <span
          className={`h-[9px] w-[9px] rounded-full ${
            offline ? 'bg-[#F87171] shadow-[0_0_0_4px_rgba(248,113,113,.25)]' : 'bg-[#4ADE80] shadow-[0_0_0_4px_rgba(74,222,128,.25)]'
          }`}
        />
        {offline ? t.nav.systemOffline : t.nav.systemOnline}
      </div>
      <div className="mt-1">{formatWibLongDate(new Date().toISOString(), lang)}</div>
    </div>
  );

  return (
    <StaffContext.Provider
      value={{ user: viewUser, site: viewSite, operatorsCanInvite: viewCanInvite, refreshSite, handleStaffError }}
    >
      <div className="min-h-screen flex flex-col bg-page text-stone-900">
        {/* Top bar */}
        <header className="staff-header sticky top-0 z-30 h-[60px] px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t.nav.openMenu}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to={isAdmin ? '/admin' : '/staff/scan'} className="min-w-0">
              <BrandMark siteName={viewSite.siteName} logoUrl={viewSite.logoUrl} suffix={t.nav.appName} />
            </Link>
          </div>

          <div className="flex items-center gap-3 sm:gap-3.5 shrink-0">
            <div className="hidden sm:flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="h-[34px] w-[34px] rounded-full bg-gradient-to-br from-[#FDE68A] to-[#FB923C] text-[#7C2D12] flex items-center justify-center text-[0.8125rem] font-bold"
              >
                {initials}
              </span>
              <span className="flex flex-col leading-tight text-sm">
                <b className="font-semibold text-stone-900 whitespace-nowrap">{viewUser.name}</b>
                <span className="text-xs text-stone-500 whitespace-nowrap">{t.roles[viewUser.role]}</span>
              </span>
            </div>

            <LanguageToggle />

            <button
              type="button"
              onClick={() => setPwdOpen(true)}
              aria-label={t.auth.changePassword}
              title={t.auth.changePassword}
              className="h-9 w-9 flex items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-600 hover:bg-stone-100 hover:text-stone-900 transition-colors"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 h-9 text-sm font-medium text-stone-700 hover:bg-stone-100 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t.auth.logout}</span>
            </button>
          </div>
        </header>

        <div className="flex flex-1 min-h-0">
          {/* Desktop sidebar */}
          <aside className="sidebar hidden lg:flex flex-col w-60 shrink-0 px-3.5 py-5 sticky top-[60px] h-[calc(100vh-60px)]">
            <nav aria-label="Staff navigation" className="flex-1 flex flex-col">
              {renderNavLinks()}
              {statusCard}
            </nav>
          </aside>

          {/* Mobile sidebar drawer */}
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-40 lg:hidden flex">
              <div
                className="fixed inset-0 bg-stone-900/50"
                onClick={() => setMobileMenuOpen(false)}
                aria-hidden="true"
              />
              <aside className="sidebar relative z-50 w-64 max-w-[80vw] h-full p-4 flex flex-col">
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/15">
                  <div className="text-sm">
                    <div className="font-semibold text-white">{viewUser.name}</div>
                    <div className="text-xs text-[#9CC9B6]">{t.roles[viewUser.role]}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label={t.common.close}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#CFE8DD] hover:bg-white/10"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <nav aria-label="Staff mobile navigation" className="flex-1 overflow-y-auto flex flex-col">
                  {renderNavLinks(() => setMobileMenuOpen(false))}
                  {statusCard}
                </nav>
              </aside>
            </div>
          )}

          {/* Main content */}
          <main className="flex-1 min-w-0 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-7 staff-main">
            <div key={pathname} className="page-enter">
              {offline ? (
                <div className="max-w-xl pt-6">
                  {loading ? (
                    <LoadingState rows={3} />
                  ) : (
                    <ErrorBanner message={error ?? 'Session unavailable'} onRetry={() => void loadSession()} />
                  )}
                </div>
              ) : viewUser.role !== 'admin' && isAdminOnlyPath(pathname) ? null : (
                <Outlet />
              )}
            </div>
          </main>
        </div>

        {/* Change password modal */}
        {pwdOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="change-pwd-title"
            className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4"
          >
            <div className="modal-panel w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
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
