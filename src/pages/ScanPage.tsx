import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, QrCode, X, XCircle } from 'lucide-react';
import { scanInvitation, type ScanResponse } from '../api';
import { ErrorBanner } from '../components/ErrorBanner';
import { useStaff } from '../components/StaffLayout';
import { useI18n } from '../i18n/I18nContext';

export function ScanPage() {
  const { t } = useI18n();
  const { handleStaffError } = useStaff();

  const inputRef = useRef<HTMLInputElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);

  const isSecure = typeof window !== 'undefined' && window.isSecureContext;

  const focusInput = () => {
    if (!cameraOpen) {
      inputRef.current?.focus();
    }
  };

  useEffect(() => {
    focusInput();
    const interval = window.setInterval(() => {
      if (!cameraOpen && document.activeElement?.tagName !== 'BUTTON') {
        inputRef.current?.focus();
      }
    }, 3000);
    return () => window.clearInterval(interval);
  }, [cameraOpen]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const showResultForFiveSeconds = (res: ScanResponse) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    setScanResult(res);
    timerRef.current = window.setTimeout(() => {
      setScanResult(null);
    }, 5000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed || submitting) {
      focusInput();
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await scanInvitation(trimmed);
      showResultForFiveSeconds(res);
      setCode('');
    } catch (err) {
      setError(handleStaffError(err));
    } finally {
      setSubmitting(false);
      window.setTimeout(focusInput, 10);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">{t.scan.title}</h1>
          <p className="mt-1 text-sm text-stone-600">{t.scan.subtitle}</p>
        </div>

        {isSecure && (
          <button
            type="button"
            onClick={() => setCameraOpen((v) => !v)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 hover:bg-stone-100 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>{t.scan.useCamera}</span>
          </button>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={() => setError(null)} />}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-sm space-y-3"
      >
        <label
          htmlFor="scanner-code-input"
          className="block text-sm font-semibold text-stone-800"
        >
          {t.scan.inputLabel}
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            ref={inputRef}
            id="scanner-code-input"
            type="text"
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={t.scan.inputPlaceholder}
            className="flex-1 min-h-[56px] rounded-xl border-2 border-stone-300 bg-stone-50 px-4 py-3 text-lg font-mono text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-none focus:border-brand"
          />
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[56px] rounded-xl bg-brand hover:bg-brand-hover px-6 py-3 text-base font-semibold text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {t.scan.submitScan}
          </button>
        </div>
      </form>

      {cameraOpen && (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-stone-900">
              {t.scan.cameraPlaceholderTitle}
            </h2>
            <button
              type="button"
              onClick={() => {
                setCameraOpen(false);
                window.setTimeout(focusInput, 10);
              }}
              aria-label={t.common.close}
              className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="rounded-xl border border-dashed border-stone-300 bg-stone-100 py-12 px-4 text-center space-y-2">
            <Camera className="h-10 w-10 text-stone-400 mx-auto" aria-hidden="true" />
            <p className="text-sm text-stone-600 max-w-md mx-auto">
              {t.scan.cameraPlaceholderBody}
            </p>
          </div>
        </div>
      )}

      {/* Big 5-second result panel */}
      {scanResult ? (
        scanResult.ok ? (
          <div
            role="status"
            aria-live="polite"
            className="rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-6 sm:p-8 text-emerald-950 shadow-sm"
          >
            <div className="flex items-start gap-4">
              <div className="h-14 w-14 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              </div>
              <div className="space-y-1.5 min-w-0">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  {t.scan.checkedInHeading}
                </div>
                <div className="text-2xl sm:text-3xl font-bold text-stone-900">
                  {scanResult.visit.name}
                </div>
                <div className="text-base font-medium text-stone-700">
                  {scanResult.visit.company}
                </div>
                <div className="pt-2 text-sm font-semibold text-emerald-900">
                  {t.checkin.visitingLabel}: {scanResult.visit.host} ·{' '}
                  {scanResult.visit.purpose}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div
            role="alert"
            className="rounded-2xl border-2 border-red-500 bg-red-50 p-6 sm:p-8 text-red-950 shadow-sm"
          >
            <div className="flex items-start gap-4">
              <div className="h-14 w-14 rounded-full bg-red-600 text-white flex items-center justify-center shrink-0">
                <XCircle className="h-8 w-8" aria-hidden="true" />
              </div>
              <div className="space-y-1.5 min-w-0">
                <div className="text-xs font-bold uppercase tracking-wider text-red-700">
                  {t.scan.rejectedHeading}
                </div>
                <div className="text-xl sm:text-2xl font-bold text-red-900">
                  {t.scan.reasons[scanResult.reason]}
                </div>
                {scanResult.invitation && (
                  <div className="pt-1 text-sm text-red-800">
                    {scanResult.invitation.name} — {scanResult.invitation.company}
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      ) : (
        <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-stone-500 space-y-2">
          <QrCode className="h-10 w-10 mx-auto text-stone-300" aria-hidden="true" />
          <p className="text-sm font-medium">{t.scan.waitingPrompt}</p>
        </div>
      )}
    </div>
  );
}
