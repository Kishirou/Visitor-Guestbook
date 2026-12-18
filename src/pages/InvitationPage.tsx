import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertTriangle, Ban, Download, ImageDown } from 'lucide-react';
import QRCode from 'qrcode';
import {
  ApiError,
  getInvitationCardPdfUrl,
  getInvitationCardPngUrl,
  getPublicInvitation,
  type PublicInvitationInfo,
} from '../api';
import { BrandMark } from '../components/BrandMark';
import { ErrorBanner } from '../components/ErrorBanner';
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
  const [qr, setQr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      setInfo(await getPublicInvitation(code));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) setNotFound(true);
      else setError(err instanceof Error ? err.message : t.common.loading);
    } finally {
      setLoading(false);
    }
  }, [code, t.common.loading]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    // Same content as the printed card: the invitation link. The scanner accepts the link or the bare code.
    QRCode.toDataURL(`${window.location.origin}/i/${code}`, { margin: 0, width: 360, errorCorrectionLevel: 'M', color: { dark: '#052E16' } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [code]);

  const isInvalid = info?.status === 'cancelled' || info?.status === 'expired';

  return (
    <div className="min-h-screen flex flex-col bg-page">
      <header className="phone-head px-5 py-3.5">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
          <BrandMark siteName={info?.siteName ?? t.common.appName} tone="light" />
          <LanguageToggle tone="light" />
        </div>
      </header>

      <main className="flex-1 px-5 pt-5 pb-8">
        <div className="max-w-lg mx-auto flex flex-col gap-[18px]">
          {loading ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-6">
              <LoadingState rows={4} />
            </div>
          ) : notFound ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center space-y-3">
              <div className="mx-auto h-12 w-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
                <AlertTriangle className="h-6 w-6" aria-hidden="true" />
              </div>
              <h1 className="text-lg font-bold text-stone-900">{t.invitation.notFoundTitle}</h1>
              <p className="text-sm text-stone-600">{t.invitation.notFoundBody}</p>
            </div>
          ) : error || !info ? (
            <ErrorBanner message={error ?? 'Error loading invitation'} onRetry={() => void load()} />
          ) : (
            <>
              {/* The ticket */}
              <section
                className={`relative overflow-hidden rounded-[22px] text-white shadow-[0_18px_34px_-18px_rgba(15,118,110,.85)] ${
                  isInvalid ? 'bg-gradient-to-br from-[#4B5563] to-[#1F2937]' : 'bg-[linear-gradient(150deg,#15803D_0%,#0F766E_55%,#0E7490_100%)]'
                }`}
              >
                <div aria-hidden="true" className="absolute -right-[50px] -top-[50px] h-[170px] w-[170px] rounded-full bg-white/[.12]" />
                <div aria-hidden="true" className="absolute -left-10 bottom-[150px] h-[120px] w-[120px] rounded-full bg-white/[.08]" />
                <div className="relative px-[22px] pt-[22px] text-center">
                  <div className="inline-block rounded-full bg-white/[.18] px-3 py-1 text-xs font-bold uppercase tracking-[.08em]">
                    {t.invitation.kicker}
                  </div>
                  <h1 className="mt-3 mb-0.5 text-[1.625rem] font-bold leading-tight">{info.name}</h1>
                  <div className="text-[0.9375rem] text-white/90">{info.company}</div>
                </div>

                {isInvalid ? (
                  <div role="alert" className="relative mx-[22px] mt-[18px] rounded-2xl bg-white/[.14] p-4 flex items-start gap-3">
                    {info.status === 'cancelled' ? (
                      <Ban className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <p className="text-sm font-medium">
                      {info.status === 'cancelled' ? t.invitation.cancelledNotice : t.invitation.expiredNotice}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="relative mx-auto mt-[18px] w-max rounded-[18px] bg-white p-3.5 shadow-[0_12px_24px_-10px_rgba(0,0,0,.35)]">
                      {qr ? (
                        <img src={qr} alt={t.invitation.cardAlt} width={180} height={180} className="block h-[180px] w-[180px]" />
                      ) : (
                        <div className="h-[180px] w-[180px]" />
                      )}
                    </div>
                    <div className="relative px-[22px] pt-3 text-center text-sm text-white/90">
                      {info.status === 'used' ? t.invitation.usedNotice : t.invitation.showQr}
                    </div>
                  </>
                )}

                <div className="relative mt-[18px] flex justify-between gap-3 border-t-2 border-dashed border-white/35 px-[22px] pt-4 pb-5 text-[0.8125rem]">
                  <span>
                    <span className="block opacity-80">{t.invitation.validLabel}</span>
                    <b className="text-base">{formatDateRange(info.validFrom, info.validTo, lang)}</b>
                  </span>
                  <span className="text-right">
                    <span className="block opacity-80">{t.invitation.statusLabel}</span>
                    <span
                      className={`mt-0.5 inline-block rounded-full px-2.5 py-0.5 font-bold ${
                        info.status === 'waiting'
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : info.status === 'used'
                            ? 'bg-[#E0F2FE] text-[#075985]'
                            : info.status === 'cancelled'
                              ? 'bg-[#FEE2E2] text-[#991B1B]'
                              : 'bg-[#F3F4F6] text-[#4B5563]'
                      }`}
                    >
                      {info.status === 'waiting' ? `✓ ${t.invitation.validBadge}` : t.invitationStatus[info.status]}
                    </span>
                  </span>
                </div>
              </section>

              <section className="rounded-2xl border border-[#BBF7D0] bg-white px-5 py-4 shadow-[0_8px_20px_-12px_rgba(22,101,52,.35)]">
                <dl className="grid grid-cols-[96px_1fr] gap-y-3 text-[0.9375rem]">
                  <dt className="text-stone-500">{t.checkin.hostLabelShort}</dt>
                  <dd className="font-semibold">{info.host}</dd>
                  <dt className="text-stone-500">{t.invitation.purposeLabel}</dt>
                  <dd>
                    <span className="inline-block rounded-full bg-brand px-2.5 py-0.5 text-[0.8125rem] font-semibold text-white">
                      {info.purpose}
                    </span>
                  </dd>
                </dl>
              </section>

              {!isInvalid && (
                <>
                  <button
                    type="button"
                    onClick={() => openDownloadUrl(getInvitationCardPdfUrl(code))}
                    className="h-[54px] rounded-[14px] bg-brand hover:bg-brand-hover text-base font-bold text-white inline-flex items-center justify-center gap-2.5"
                  >
                    <Download className="h-5 w-5" aria-hidden="true" />
                    {t.invitation.downloadPdf}
                  </button>
                  <a
                    href={getInvitationCardPngUrl(code)}
                    download="undangan.png"
                    className="h-[50px] rounded-[14px] border-[1.5px] border-[#0F766E] bg-white text-[0.9375rem] font-semibold text-[#0F766E] inline-flex items-center justify-center gap-2 hover:bg-[#F0FDFA]"
                  >
                    <ImageDown className="h-[18px] w-[18px]" aria-hidden="true" />
                    {t.invitation.saveImage}
                  </a>
                </>
              )}
              <p className="text-center text-[0.8125rem] leading-relaxed text-stone-500">{t.invitation.footNote}</p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
