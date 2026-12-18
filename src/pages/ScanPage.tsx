import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CheckCircle2, QrCode, X, XCircle } from 'lucide-react';
import {
  listInvitations,
  listTodayVisits,
  scanInvitation,
  type ScanResponse,
  type Visit,
} from '../api';
import { CameraScanner } from '../components/CameraScanner';
import { ErrorBanner } from '../components/ErrorBanner';
import { useStaff } from '../components/StaffLayout';
import { VisitTypeBadge } from '../components/VisitTypeBadge';
import { useI18n } from '../i18n/I18nContext';
import { formatDateRange, formatWibLongDate, formatWibTime } from '../utils/format';

export function ScanPage() {
  const { t, lang } = useI18n();
  const { user, operatorsCanInvite, handleStaffError } = useStaff();

  const inputRef = useRef<HTMLInputElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResponse | null>(null);
  const [resultAt, setResultAt] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [today, setToday] = useState<Visit[]>([]);
  const [waiting, setWaiting] = useState<number | null>(null);
  const [now, setNow] = useState(() => new Date());

  const isSecure = typeof window !== 'undefined' && window.isSecureContext;
  const canSeeInvites = user.role === 'admin' || operatorsCanInvite;

  const loadSide = useCallback(async () => {
    try {
      const res = await listTodayVisits();
      setToday(res.items);
    } catch {
      /* the side panel is a convenience; scanning still works */
    }
    if (canSeeInvites) {
      try {
        const inv = await listInvitations({ status: 'waiting', page: 1, pageSize: 1 });
        setWaiting(inv.total);
      } catch {
        setWaiting(null);
      }
    }
  }, [canSeeInvites]);

  useEffect(() => {
    void loadSide();
    const id = window.setInterval(() => {
      setNow(new Date());
      void loadSide();
    }, 30000);
    return () => window.clearInterval(id);
  }, [loadSide]);

  const focusInput = () => {
    if (!cameraOpen) inputRef.current?.focus();
  };

  useEffect(() => {
    focusInput();
    // A USB scanner types into whatever has focus: keep the box focused.
    const interval = window.setInterval(() => {
      const tag = document.activeElement?.tagName;
      if (!cameraOpen && tag !== 'BUTTON' && tag !== 'INPUT' && tag !== 'A') {
        inputRef.current?.focus();
      }
    }, 3000);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraOpen]);

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  const showResult = (res: ScanResponse) => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setScanResult(res);
    setResultAt(new Date().toISOString());
    timerRef.current = window.setTimeout(() => setScanResult(null), 8000);
  };

  const runScan = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await scanInvitation(trimmed);
      showResult(res);
      setCode('');
      if (res.ok) void loadSide();
    } catch (err) {
      setError(handleStaffError(err));
    } finally {
      setSubmitting(false);
      window.setTimeout(focusInput, 10);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runScan(code);
  };

  const people = today.reduce((n, v) => n + v.peopleCount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.625rem] font-bold tracking-tight text-stone-900">{t.scan.title}</h1>
          <p className="mt-1 text-[0.9375rem] text-stone-600">{t.scan.subtitle}</p>
        </div>
        <div className="text-sm text-stone-500 tabular-nums">
          {formatWibLongDate(now.toISOString(), lang)} · {formatWibTime(now.toISOString())} {t.common.wibSuffix}
        </div>
      </div>

      <div className="flex flex-wrap gap-[22px] items-start">
        <div className="flex-[3_1_520px] min-w-0 space-y-[18px]">
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-[#BBF7D0] bg-gradient-to-br from-white via-[#F0FDF4] to-[#E0F2FE] p-[22px] space-y-3.5 shadow-[0_12px_26px_-16px_rgba(22,101,52,.45)]"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#166534]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#16A34A] shadow-[0_0_0_4px_#DCFCE7]" />
                {t.scan.ready}
              </span>
              <button
                type="button"
                disabled={!isSecure}
                onClick={() => setCameraOpen((v) => !v)}
                className="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-stone-300 bg-white text-[0.8125rem] font-medium text-stone-700 hover:bg-stone-100 disabled:text-stone-400 disabled:hover:bg-white disabled:cursor-not-allowed"
              >
                {cameraOpen ? <X className="h-4 w-4" /> : <Camera className="h-4 w-4" aria-hidden="true" />}
                {isSecure ? (cameraOpen ? t.common.close : t.scan.useCamera) : t.scan.cameraNeedsHttps}
              </button>
            </div>
            <label htmlFor="scanner-code-input" className="block text-sm font-semibold text-stone-900">
              {t.scan.inputLabel}
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                ref={inputRef}
                id="scanner-code-input"
                type="text"
                autoFocus
                autoComplete="off"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={t.scan.inputPlaceholder}
                className="flex-1 min-w-0 h-14 w-full rounded-xl border-2 border-[#166534] bg-white px-4 text-lg font-medium text-stone-900 placeholder:text-stone-400 shadow-[0_0_0_4px_rgba(22,101,52,.12)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="h-14 rounded-xl bg-brand hover:bg-brand-hover px-[22px] text-base font-bold text-white whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {t.scan.submitScan}
              </button>
            </div>
            {cameraOpen && isSecure && (
              <div className="pt-1 space-y-2">
                <CameraScanner onCode={(text) => void runScan(text)} deniedText={t.scan.cameraDenied} />
                <p className="text-center text-sm text-stone-600">{t.scan.cameraHint}</p>
              </div>
            )}
          </form>

          {error && <ErrorBanner message={error} onRetry={() => setError(null)} />}

          {scanResult ? (
            scanResult.ok ? (
              <section
                role="status"
                aria-live="polite"
                className="overflow-hidden rounded-2xl border border-[#86EFAC] bg-white shadow-[0_16px_30px_-18px_rgba(22,101,52,.6)]"
              >
                <div className="hero flex items-center gap-2.5 px-[22px] py-3.5 text-[0.9375rem] font-bold">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  {t.scan.checkedInHeading} · {formatWibTime(resultAt)}
                </div>
                <div className="flex flex-wrap gap-6 p-[22px]">
                  <div className="flex-[1_1_260px] min-w-0">
                    <div className="text-[1.875rem] font-bold leading-tight tracking-tight text-[#14532D] break-words">
                      {scanResult.visit.name}
                    </div>
                    <div className="mt-1 text-base text-stone-600">{scanResult.visit.company}</div>
                  </div>
                  <dl className="flex-[1_1_220px] grid grid-cols-[96px_1fr] gap-y-2.5 text-[0.9375rem]">
                    <dt className="text-stone-500">{t.checkin.hostLabelShort}</dt>
                    <dd className="font-semibold">{scanResult.visit.host}</dd>
                    <dt className="text-stone-500">{t.checkin.purposeSummaryLabel}</dt>
                    <dd className="font-semibold">{scanResult.visit.purpose}</dd>
                    <dt className="text-stone-500">{t.scan.validLabel}</dt>
                    <dd className="font-semibold">
                      {formatDateRange(scanResult.invitation.validFrom, scanResult.invitation.validTo, lang)}
                    </dd>
                  </dl>
                </div>
              </section>
            ) : (
              <section
                role="alert"
                className={`overflow-hidden rounded-2xl border bg-white ${
                  scanResult.reason === 'already_today' || scanResult.reason === 'not_yet_valid'
                    ? 'border-[#FDE68A]'
                    : 'border-[#FCA5A5]'
                }`}
              >
                <div
                  className={`flex items-center gap-2.5 px-[22px] py-3.5 text-[0.9375rem] font-bold ${
                    scanResult.reason === 'already_today' || scanResult.reason === 'not_yet_valid'
                      ? 'bg-gradient-to-r from-[#FEF3C7] to-[#FFEDD5] text-[#92400E]'
                      : 'bg-gradient-to-r from-[#DC2626] to-[#E11D48] text-white'
                  }`}
                >
                  <XCircle className="h-5 w-5" aria-hidden="true" />
                  {t.scan.rejectedHeading} · {formatWibTime(resultAt)}
                </div>
                <div className="p-[22px]">
                  <div className="text-2xl font-bold text-stone-900">{t.scan.reasons[scanResult.reason]}</div>
                  {scanResult.invitation && (
                    <div className="mt-1.5 text-base text-stone-600">
                      {scanResult.invitation.name} — {scanResult.invitation.company} ·{' '}
                      {formatDateRange(scanResult.invitation.validFrom, scanResult.invitation.validTo, lang)}
                    </div>
                  )}
                </div>
              </section>
            )
          ) : (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white/70 p-10 text-center text-stone-500 space-y-2">
              <QrCode className="h-10 w-10 mx-auto text-stone-300" aria-hidden="true" />
              <p className="text-sm font-medium">{t.scan.waitingPrompt}</p>
            </div>
          )}
        </div>

        <aside className="flex-[2_1_320px] min-w-0 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-[0_12px_26px_-18px_rgba(15,23,42,.35)]">
          <div className="grid grid-cols-2 border-b border-stone-100">
            <div className="stat-green px-5 py-[18px] text-white">
              <div className="text-[0.8125rem] text-white/90">{t.scan.todayGuests}</div>
              <div className="text-[1.875rem] font-bold tabular-nums">{today.length}</div>
            </div>
            {waiting !== null ? (
              <div className="px-5 py-[18px] bg-gradient-to-br from-[#FEF3C7] to-[#FFEDD5] text-[#92400E]">
                <div className="text-[0.8125rem]">{t.scan.waitingInvites}</div>
                <div className="text-[1.875rem] font-bold tabular-nums">{waiting}</div>
              </div>
            ) : (
              <div className="px-5 py-[18px] bg-gradient-to-br from-[#E0F2FE] to-[#DBEAFE] text-[#075985]">
                <div className="text-[0.8125rem]">{t.scan.peopleToday}</div>
                <div className="text-[1.875rem] font-bold tabular-nums">{people}</div>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between px-5 pt-4 pb-2">
            <h2 className="text-[0.9375rem] font-semibold">{t.scan.recentTitle}</h2>
            <Link to="/staff/today" className="text-sm font-semibold text-brand hover:underline">
              {t.scan.seeAll}
            </Link>
          </div>
          {today.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-stone-500">{t.scan.noneYet}</p>
          ) : (
            <ul className="px-2 pb-2.5">
              {today.slice(0, 6).map((v, i) => (
                <li
                  key={v.id}
                  className={`flex items-center gap-3 rounded-[10px] px-3 py-2.5 ${
                    i === 0 ? 'bg-gradient-to-r from-[#F0FDF4] to-white' : ''
                  }`}
                >
                  <span className="w-12 text-sm font-semibold tabular-nums">{formatWibTime(v.checkedInAt)}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block truncate text-sm font-semibold">{v.name}</span>
                    <span className="block truncate text-[0.8125rem] text-stone-500">→ {v.host}</span>
                  </span>
                  <VisitTypeBadge type={v.type} />
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
