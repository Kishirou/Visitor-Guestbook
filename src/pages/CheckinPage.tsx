import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  ApiError,
  autoCheckin,
  checkin,
  forget,
  getSite,
  lookupVisitor,
  updateMyVisit,
  type SiteInfo,
  type Visit,
} from '../api';
import { BrandMark } from '../components/BrandMark';
import { ErrorBanner } from '../components/ErrorBanner';
import {
  HostPurposeFields,
  OTHER_HOST_VALUE,
} from '../components/HostPurposeFields';
import { LanguageToggle } from '../components/LanguageToggle';
import { LoadingState } from '../components/LoadingState';
import { useToast } from '../components/ToastContext';
import { useI18n } from '../i18n/I18nContext';
import { formatWibDateTime, isWithinEditWindow } from '../utils/format';

export function CheckinPage() {
  const { t, lang } = useI18n();
  const { showToast } = useToast();

  const [site, setSite] = useState<SiteInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Checked-in state
  const [checkedInVisit, setCheckedInVisit] = useState<Visit | null>(null);
  const [checkinStatus, setCheckinStatus] = useState<'checked_in' | 'already' | null>(null);
  const [editableUntil, setEditableUntil] = useState<string | null>(null);

  // Inline edit visit state
  const [editingVisit, setEditingVisit] = useState(false);
  const [editHost, setEditHost] = useState('');
  const [editHostOther, setEditHostOther] = useState('');
  const [editPurpose, setEditPurpose] = useState('');
  const [editPeople, setEditPeople] = useState(1);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Main form state
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedHost, setSelectedHost] = useState('');
  const [hostOtherText, setHostOtherText] = useState('');
  const [purpose, setPurpose] = useState('');
  const [peopleCount, setPeopleCount] = useState(1);
  const [remember, setRemember] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Lookup panel state ("Been here before?")
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupName, setLookupName] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupMsg, setLookupMsg] = useState<{ type: 'found' | 'not_found' | 'error'; text: string } | null>(null);

  const initPage = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [siteInfo, autoRes] = await Promise.all([getSite(), autoCheckin()]);
      setSite(siteInfo);
      if (autoRes.status === 'checked_in' || autoRes.status === 'already') {
        setCheckedInVisit(autoRes.visit);
        setCheckinStatus(autoRes.status);
        setEditableUntil(autoRes.editableUntil);
      } else {
        setCheckedInVisit(null);
        setCheckinStatus(null);
        setEditableUntil(null);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : t.common.loading);
    } finally {
      setLoading(false);
    }
  }, [t.common.loading]);

  useEffect(() => {
    void initPage();
  }, [initPage]);

  const resetForm = () => {
    setName('');
    setCompany('');
    setPhone('');
    setSelectedHost('');
    setHostOtherText('');
    setPurpose('');
    setPeopleCount(1);
    setRemember(true);
    setFieldErrors({});
    setSubmitError(null);
    setLookupMsg(null);
  };

  const handleCheckinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setFieldErrors({});

    const hostIsOther = selectedHost === OTHER_HOST_VALUE;
    const hostValue = hostIsOther ? hostOtherText.trim() : selectedHost;

    // Client-side validation mirroring contract fields
    const localErrors: Record<string, string> = {};
    if (!name.trim()) localErrors.name = t.common.required;
    if (!company.trim()) localErrors.company = t.common.required;
    if (!phone.trim()) localErrors.phone = t.common.required;
    if (!hostValue) localErrors.host = t.common.required;
    if (!purpose) localErrors.purpose = t.common.required;

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await checkin({
        name: name.trim(),
        company: company.trim(),
        phone: phone.trim(),
        host: hostValue,
        hostIsOther,
        purpose,
        peopleCount,
        remember,
      });
      setCheckedInVisit(res.visit);
      setCheckinStatus(res.status);
      setEditableUntil(res.editableUntil);
      setEditingVisit(false);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.error === 'rate_limited') {
          setSubmitError(t.checkin.rateLimited);
        } else if (err.fields) {
          setFieldErrors(err.fields);
          setSubmitError(err.message);
        } else {
          setSubmitError(err.message);
        }
      } else {
        setSubmitError(err instanceof Error ? err.message : 'Error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupMsg(null);
    if (!lookupPhone.trim() || !lookupName.trim()) {
      setLookupMsg({ type: 'not_found', text: t.checkin.lookupNotFound });
      return;
    }
    setLookupLoading(true);
    try {
      const res = await lookupVisitor({
        phone: lookupPhone.trim(),
        name: lookupName.trim(),
        remember,
      });
      if (!res.found) {
        setLookupMsg({ type: 'not_found', text: t.checkin.lookupNotFound });
        return;
      }
      setName(res.prefill.name);
      setCompany(res.prefill.company);
      setPhone(lookupPhone.trim());
      if (res.prefill.hostIsOther) {
        setSelectedHost(OTHER_HOST_VALUE);
        setHostOtherText(res.prefill.host);
      } else {
        setSelectedHost(res.prefill.host);
        setHostOtherText('');
      }
      setPurpose(res.prefill.purpose);
      setFieldErrors({});
      setLookupMsg({ type: 'found', text: t.checkin.lookupFound });
      setLookupOpen(false);
      showToast(t.checkin.lookupFound, 'success');
    } catch (err) {
      if (err instanceof ApiError && err.error === 'rate_limited') {
        setLookupMsg({ type: 'error', text: t.checkin.rateLimited });
      } else {
        setLookupMsg({
          type: 'error',
          text: err instanceof Error ? err.message : 'Lookup failed',
        });
      }
    } finally {
      setLookupLoading(false);
    }
  };

  const openEditVisit = () => {
    if (!checkedInVisit || !site) return;
    const isKnownHost = site.hosts.some((h) => h.name === checkedInVisit.host);
    if (isKnownHost) {
      setEditHost(checkedInVisit.host);
      setEditHostOther('');
    } else {
      setEditHost(OTHER_HOST_VALUE);
      setEditHostOther(checkedInVisit.host);
    }
    setEditPurpose(checkedInVisit.purpose);
    setEditPeople(checkedInVisit.peopleCount);
    setEditError(null);
    setEditingVisit(true);
  };

  const handleSaveEditVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkedInVisit) return;
    const hostIsOther = editHost === OTHER_HOST_VALUE;
    const hostValue = hostIsOther ? editHostOther.trim() : editHost;
    if (!hostValue || !editPurpose) {
      setEditError(t.common.required);
      return;
    }

    setEditSaving(true);
    setEditError(null);
    try {
      const res = await updateMyVisit(checkedInVisit.id, {
        host: hostValue,
        hostIsOther,
        purpose: editPurpose,
        peopleCount: editPeople,
      });
      setCheckedInVisit(res.visit);
      setEditingVisit(false);
      showToast(t.common.savedSuccess, 'success');
    } catch (err) {
      if (err instanceof ApiError && err.error === 'edit_window_closed') {
        setEditError(t.checkin.editWindowClosed);
      } else {
        setEditError(err instanceof Error ? err.message : 'Update failed');
      }
    } finally {
      setEditSaving(false);
    }
  };

  const handleForget = async () => {
    try {
      await forget();
    } catch {
      // Proceed to clear local UI state
    }
    setCheckedInVisit(null);
    setCheckinStatus(null);
    setEditableUntil(null);
    setEditingVisit(false);
    resetForm();
  };

  const canEdit = isWithinEditWindow(editableUntil);

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col">
      <header className="bg-white border-b border-stone-200 px-4 py-3">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
          <BrandMark siteName={site?.siteName ?? t.common.appName} logoUrl={site?.logoUrl} />
          <LanguageToggle />
        </div>
      </header>

      <main className="flex-1 px-4 py-5 sm:py-8">
        <div className="max-w-lg mx-auto">
          {loading ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
              <LoadingState rows={5} />
            </div>
          ) : loadError || !site ? (
            <ErrorBanner
              message={loadError ?? 'Failed to load site info'}
              onRetry={() => void initPage()}
            />
          ) : checkedInVisit ? (
            /* Checked-in confirmation screen */
            <section
              aria-labelledby="checked-in-heading"
              className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-7 shadow-sm space-y-6"
            >
              <div className="text-center space-y-3">
                <div className="mx-auto h-16 w-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <CheckCircle2 className="h-10 w-10" aria-hidden="true" />
                </div>
                <h1
                  id="checked-in-heading"
                  className="text-2xl font-bold text-stone-900 text-balance"
                >
                  {checkedInVisit.type === 'returning'
                    ? t.checkin.welcomeBackTitle.replace('{name}', checkedInVisit.name)
                    : t.checkin.checkedInTitle}
                </h1>
                {checkinStatus === 'already' && (
                  <p className="text-sm text-stone-600">{t.checkin.alreadyCheckedInNote}</p>
                )}
              </div>

              <dl className="divide-y divide-stone-100 border-y border-stone-200 text-sm">
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-stone-500">{t.checkin.nameLabel}</dt>
                  <dd className="font-semibold text-stone-900 text-right">
                    {checkedInVisit.name}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-stone-500">{t.checkin.companyLabel}</dt>
                  <dd className="font-medium text-stone-900 text-right">
                    {checkedInVisit.company}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-stone-500">{t.checkin.visitingLabel}</dt>
                  <dd className="font-semibold text-stone-900 text-right">
                    {checkedInVisit.host}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-stone-500">{t.checkin.purposeSummaryLabel}</dt>
                  <dd className="font-medium text-stone-900 text-right">
                    {checkedInVisit.purpose}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-stone-500">{t.checkin.peopleSummaryLabel}</dt>
                  <dd className="font-medium text-stone-900 tabular-nums text-right">
                    {checkedInVisit.peopleCount}{' '}
                    {checkedInVisit.peopleCount === 1
                      ? t.common.personUnit
                      : t.common.peopleUnit}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-stone-500">{t.checkin.timeLabel}</dt>
                  <dd className="font-mono text-stone-900 tabular-nums text-right">
                    {formatWibDateTime(checkedInVisit.checkedInAt, lang)} {t.common.wibSuffix}
                  </dd>
                </div>
              </dl>

              {editingVisit && (
                <form
                  onSubmit={handleSaveEditVisit}
                  className="rounded-xl bg-stone-50 border border-stone-200 p-4 space-y-4"
                >
                  {editError && <ErrorBanner message={editError} />}
                  <HostPurposeFields
                    idPrefix="edit-my-visit"
                    hosts={site.hosts}
                    purposes={site.purposes}
                    selectedHost={editHost}
                    hostOtherText={editHostOther}
                    onSelectHost={setEditHost}
                    onChangeHostOtherText={setEditHostOther}
                    purpose={editPurpose}
                    onChangePurpose={setEditPurpose}
                    peopleCount={editPeople}
                    onChangePeopleCount={setEditPeople}
                  />
                  <div className="flex gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditingVisit(false)}
                      className="flex-1 min-h-[44px] rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                    >
                      {t.common.cancel}
                    </button>
                    <button
                      type="submit"
                      disabled={editSaving}
                      className="flex-1 min-h-[44px] rounded-xl bg-brand hover:bg-brand-hover px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      {editSaving ? t.common.saving : t.checkin.saveChanges}
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {canEdit && !editingVisit && (
                  <button
                    type="button"
                    onClick={openEditVisit}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm font-semibold text-stone-800 hover:bg-stone-50 transition-colors"
                  >
                    <Edit3 className="h-4 w-4" aria-hidden="true" />
                    <span>{t.checkin.changeVisit}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleForget}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-stone-600 hover:text-stone-900 hover:bg-stone-100 transition-colors"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>{t.checkin.notYou}</span>
                </button>
              </div>
            </section>
          ) : (
            /* Visitor check-in form */
            <div className="space-y-4">
              <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-sm space-y-5">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-stone-900">
                    {t.checkin.title}
                  </h1>
                  <p className="mt-1 text-sm text-stone-600">{t.checkin.subtitle}</p>
                </div>

                {/* "Been here before?" toggle and inline lookup panel */}
                <div className="border border-stone-200 rounded-xl bg-stone-50">
                  <button
                    type="button"
                    aria-expanded={lookupOpen}
                    onClick={() => {
                      setLookupOpen((v) => !v);
                      setLookupMsg(null);
                    }}
                    className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-sm font-semibold text-brand hover:bg-stone-100/70 rounded-xl transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Search className="h-4 w-4" aria-hidden="true" />
                      {t.checkin.beenHereBefore}
                    </span>
                    {lookupOpen ? (
                      <ChevronUp className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>

                  {lookupOpen && (
                    <form
                      onSubmit={handleLookupSubmit}
                      className="px-4 pb-4 pt-2 border-t border-stone-200 space-y-3"
                    >
                      <p className="text-xs font-medium text-stone-600">
                        {t.checkin.lookupTitle}
                      </p>
                      <div>
                        <label
                          htmlFor="lookup-phone"
                          className="block text-xs font-semibold text-stone-700 mb-1"
                        >
                          {t.checkin.lookupPhoneLabel}
                        </label>
                        <input
                          id="lookup-phone"
                          type="tel"
                          autoComplete="tel"
                          value={lookupPhone}
                          onChange={(e) => setLookupPhone(e.target.value)}
                          placeholder={t.checkin.phonePlaceholder}
                          className="w-full min-h-[44px] rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-base text-stone-900 focus:outline-none focus:border-brand"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="lookup-name"
                          className="block text-xs font-semibold text-stone-700 mb-1"
                        >
                          {t.checkin.lookupNameLabel}
                        </label>
                        <input
                          id="lookup-name"
                          type="text"
                          autoComplete="name"
                          value={lookupName}
                          onChange={(e) => setLookupName(e.target.value)}
                          placeholder={t.checkin.namePlaceholder}
                          className="w-full min-h-[44px] rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-base text-stone-900 focus:outline-none focus:border-brand"
                        />
                      </div>
                      {lookupMsg && (
                        <p
                          role="status"
                          className={`text-xs font-medium ${
                            lookupMsg.type === 'found'
                              ? 'text-emerald-700'
                              : 'text-red-600'
                          }`}
                        >
                          {lookupMsg.text}
                        </p>
                      )}
                      <button
                        type="submit"
                        disabled={lookupLoading}
                        className="w-full min-h-[44px] rounded-xl bg-stone-900 hover:bg-stone-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 transition-colors"
                      >
                        {lookupLoading ? t.checkin.lookupSearching : t.checkin.lookupButton}
                      </button>
                    </form>
                  )}
                </div>

                {submitError && <ErrorBanner message={submitError} />}

                <form onSubmit={handleCheckinSubmit} noValidate className="space-y-4">
                  <div>
                    <label
                      htmlFor="visitor-name"
                      className="block text-sm font-semibold text-stone-800 mb-1.5"
                    >
                      {t.checkin.nameLabel}
                    </label>
                    <input
                      id="visitor-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t.checkin.namePlaceholder}
                      aria-invalid={Boolean(fieldErrors.name)}
                      className={`w-full min-h-[44px] rounded-xl border bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-brand ${
                        fieldErrors.name ? 'border-red-500' : 'border-stone-300'
                      }`}
                    />
                    {fieldErrors.name && (
                      <p className="mt-1.5 text-xs font-medium text-red-600">
                        {fieldErrors.name}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="visitor-company"
                      className="block text-sm font-semibold text-stone-800 mb-1.5"
                    >
                      {t.checkin.companyLabel}
                    </label>
                    <input
                      id="visitor-company"
                      name="organization"
                      type="text"
                      autoComplete="organization"
                      required
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder={t.checkin.companyPlaceholder}
                      aria-invalid={Boolean(fieldErrors.company)}
                      className={`w-full min-h-[44px] rounded-xl border bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-brand ${
                        fieldErrors.company ? 'border-red-500' : 'border-stone-300'
                      }`}
                    />
                    {fieldErrors.company && (
                      <p className="mt-1.5 text-xs font-medium text-red-600">
                        {fieldErrors.company}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="visitor-phone"
                      className="block text-sm font-semibold text-stone-800 mb-1.5"
                    >
                      {t.checkin.phoneLabel}
                    </label>
                    <input
                      id="visitor-phone"
                      name="tel"
                      type="tel"
                      autoComplete="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={t.checkin.phonePlaceholder}
                      aria-invalid={Boolean(fieldErrors.phone)}
                      className={`w-full min-h-[44px] rounded-xl border bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-brand ${
                        fieldErrors.phone ? 'border-red-500' : 'border-stone-300'
                      }`}
                    />
                    {fieldErrors.phone && (
                      <p className="mt-1.5 text-xs font-medium text-red-600">
                        {fieldErrors.phone}
                      </p>
                    )}
                  </div>

                  <HostPurposeFields
                    idPrefix="visitor"
                    hosts={site.hosts}
                    purposes={site.purposes}
                    selectedHost={selectedHost}
                    hostOtherText={hostOtherText}
                    onSelectHost={setSelectedHost}
                    onChangeHostOtherText={setHostOtherText}
                    purpose={purpose}
                    onChangePurpose={setPurpose}
                    peopleCount={peopleCount}
                    onChangePeopleCount={setPeopleCount}
                    hostError={fieldErrors.host}
                    purposeError={fieldErrors.purpose}
                    peopleError={fieldErrors.peopleCount}
                  />

                  <div className="pt-1">
                    <label className="flex items-start gap-3 cursor-pointer select-none min-h-[44px] py-1">
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                        className="mt-0.5 h-5 w-5 rounded border-stone-300 accent-teal-700 shrink-0"
                      />
                      <span className="space-y-1">
                        <span className="block text-sm font-semibold text-stone-800">
                          {t.checkin.rememberMe}
                        </span>
                        <span className="block text-xs text-stone-500 leading-relaxed">
                          {t.checkin.retentionNotice}
                        </span>
                      </span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[48px] rounded-xl bg-brand hover:bg-brand-hover px-5 py-3 text-base font-semibold text-white transition-colors disabled:opacity-60"
                  >
                    {submitting ? t.checkin.submitting : t.checkin.submitButton}
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="py-4 px-4 text-center text-xs text-stone-500">
        <Link to="/staff/login" className="hover:text-stone-800 underline underline-offset-2">
          {t.common.staffPortalLink}
        </Link>
      </footer>
    </div>
  );
}
