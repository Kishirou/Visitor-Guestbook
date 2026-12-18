import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertTriangle, Ban, CheckCircle2, Download, QrCode } from 'lucide-react';
import {
  ApiError,
  getInvitationCardPdfUrl,
  getInvitationCardPngUrl,
  getPublicInvitation,
  type PublicInvitationInfo,
} from '../api';
import { BrandMark } from '../components/BrandMark';
import { ErrorBanner } from '../components/ErrorBanner';
import { InvitationStatusLabel } from '../components/InvitationStatusLabel';
import { LanguageToggle } from '../components/LanguageToggle';
import { LoadingState } from '../components/LoadingState';
import { useToast } from '../components/ToastContext';
import { useI18n } from '../i18n/I18nContext';
import { formatDateRange } from '../utils/format';

export function InvitationPage() {
  const { code = '' } = useParams();
  const { t, lang } = useI18n();
  const { openDownloadUrl } = useToast();

  const [info, setInfo] = useState<PublicInvitationInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      const data = await getPublicInvitation(code);
      setInfo(data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setNotFound(true);
      } else {
        setError(err instanceof Error ? err.message : t.common.loading);
      }
    } finally {
      setLoading(false);
    }
  }, [code, t.common.loading]);

  useEffect(() => {
    void load();
  }, [load]);

  const isInvalid = info?.status === 'cancelled' || info?.status === 'expired';

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col">
      <header className="bg-white border-b border-stone-200 px-4 py-3">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
          <BrandMark siteName={info?.siteName ?? t.common.appName} />
          <LanguageToggle />
        </div>
      </header>

      <main className="flex-1 px-4 py-6">
        <div className="max-w-lg mx-auto">
          {loading ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-6">
              <LoadingState rows={4} />
            </div>
          ) : notFound ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center space-y-3">
              <div className="mx-auto h-12 w-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
                <AlertTriangle className="h-6 w-6" aria-hidden="true" />
              </div>
              <h1 className="text-lg font-bold text-stone-900">
                {t.invitation.notFoundTitle}
              </h1>
              <p className="text-sm text-stone-600">{t.invitation.notFoundBody}</p>
            </div>
          ) : error || !info ? (
            <ErrorBanner
              message={error ?? 'Error loading invitation'}
              onRetry={() => void load()}
            />
          ) : (
            <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h1 className="text-lg font-bold text-stone-900">
                  {t.invitation.title}
                </h1>
                <InvitationStatusLabel status={info.status} />
              </div>

              {isInvalid ? (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-start gap-3 text-red-900"
                >
                  {info.status === 'cancelled' ? (
                    <Ban className="h-5 w-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <AlertTriangle
                      className="h-5 w-5 text-red-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <p className="text-sm font-medium">
                    {info.status === 'cancelled'
                      ? t.invitation.cancelledNotice
                      : t.invitation.expiredNotice}
                  </p>
                </div>
              ) : (
                <>
                  <div className="overflow-hidden rounded-xl border border-stone-200 bg-stone-50">
                    <img
                      src={getInvitationCardPngUrl(code)}
                      alt={t.invitation.cardAlt}
                      referrerPolicy="no-referrer"
                      className="w-full h-auto block"
                    />
                  </div>

                  {info.status === 'used' ? (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 flex items-center gap-2.5 text-sm font-medium text-emerald-900">
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" aria-hidden="true" />
                      <span>{t.invitation.usedNotice}</span>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-teal-50 border border-teal-200 p-3.5 flex items-center gap-2.5 text-sm font-semibold text-teal-900">
                      <QrCode className="h-5 w-5 text-brand shrink-0" aria-hidden="true" />
                      <span>{t.invitation.showAtEntrance}</span>
                    </div>
                  )}
                </>
              )}

              <dl className="divide-y divide-stone-100 border-t border-stone-200 text-sm">
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-stone-500">{t.invitation.guestName}</dt>
                  <dd className="font-semibold text-stone-900 text-right">{info.name}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-stone-500">{t.invitation.company}</dt>
                  <dd className="font-medium text-stone-900 text-right">{info.company}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-stone-500">{t.invitation.dateLabel}</dt>
                  <dd className="font-semibold text-stone-900 tabular-nums text-right">
                    {formatDateRange(info.validFrom, info.validTo, lang)}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-stone-500">{t.invitation.hostLabel}</dt>
                  <dd className="font-medium text-stone-900 text-right">{info.host}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-stone-500">{t.invitation.purposeLabel}</dt>
                  <dd className="font-medium text-stone-900 text-right">{info.purpose}</dd>
                </div>
              </dl>

              {!isInvalid && (
                <button
                  type="button"
                  onClick={() => openDownloadUrl(getInvitationCardPdfUrl(code))}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 hover:bg-stone-50 transition-colors"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{t.invitation.downloadPdf}</span>
                </button>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
