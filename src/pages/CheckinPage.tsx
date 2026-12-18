import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  History,
  RotateCcw,
  UserRound,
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
import { formatWibLongDate, formatWibTime, isWithinEditWindow } from '../utils/format';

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

  const input = (err?: string) =>
    `w-full h-12 rounded-[10px] border bg-white px-3.5 text-base text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-brand ${
      err ? 'border-red-500' : 'border-stone-200'
    }`;
  const fieldError = (err?: string) => (err ? <span className="mt-1.5 block text-xs font-medium text-red-600">{err}</span> : null);
  const hostDept = checkedInVisit ? site?.hosts.find((h) => h.name === checkedInVisit.host)?.department : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-page">
      <header className="phone-head px-5 py-3.5">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
          <BrandMark siteName={site?.siteName ?? t.common.appName} logoUrl={site?.logoUrl} tone="light" />
          <LanguageToggle tone="light" />
        </div>
      </header>

      <main className="flex-1 px-5 pt-6 pb-8">
        <div className="max-w-lg mx-auto">
          {loading ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-5">
              <LoadingState rows={5} />
            </div>
          ) : loadError || !site ? (
            <ErrorBanner message={loadError ?? 'Failed to load site info'} onRetry={() => void initPage()} />
          ) : checkedInVisit ? (
            /* Checked-in confirmation */
            <section aria-labelledby="checked-in-heading" className="flex flex-col gap-[18px]">
              <div className="hero relative overflow-hidden rounded-[20px] px-5 pt-6 pb-7 flex flex-col items-center text-center gap-2.5 shadow-[0_16px_30px_-16px_rgba(15,118,110,.8)]">
                <div aria-hidden="true" className="absolute -left-10 -top-11 h-[150px] w-[150px] rounded-full bg-white/[.12]" />
                <div aria-hidden="true" className="absolute -right-8 -bottom-[60px] h-[150px] w-[150px] rounded-full bg-white/[.09]" />
                <div className="relative h-[76px] w-[76px] rounded-full bg-white/[.22] flex items-center justify-center">
                  <div className="h-[52px] w-[52px] rounded-full bg-white flex items-center justify-center shadow-[0_6px_14px_-4px_rgba(0,0,0,.25)]">
                    <Check className="h-7 w-7 text-[#15803D]" strokeWidth={3} aria-hidden="true" />
                  </div>
                </div>
                <div className="relative text-[0.8125rem] font-bold uppercase tracking-[.08em] text-[#BBF7D0]">
                  {t.checkin.checkedInKicker}
                </div>
                <h1 id="checked-in-heading" className="relative text-[1.75rem] font-bold leading-tight tracking-tight text-balance">
                  {checkedInVisit.type === 'returning'
                    ? t.checkin.welcomeBackTitle.replace('{name}', checkedInVisit.name.split(' ')[0] ?? checkedInVisit.name)
                    : t.checkin.thanksTitle.replace('{name}', checkedInVisit.name.split(' ')[0] ?? checkedInVisit.name)}
                </h1>
                <p className="relative text-[0.9375rem] text-white/90">
                  {checkinStatus === 'already' ? t.checkin.alreadyCheckedInNote : t.checkin.nothingMore}
                </p>
              </div>

              <div className="overflow-hidden rounded-[14px] border border-[#BBF7D0] bg-white shadow-[0_8px_20px_-12px_rgba(22,101,52,.35)]">
                <div className="flex items-baseline justify-between px-5 py-4 bg-gradient-to-r from-[#DCFCE7] to-[#E0F2FE] border-b border-[#BBF7D0]">
                  <span className="text-sm font-medium text-[#14532D]">
                    {formatWibLongDate(checkedInVisit.checkedInAt, lang)}
                  </span>
                  <span className="text-2xl font-bold tabular-nums text-[#14532D]">
                    {formatWibTime(checkedInVisit.checkedInAt)}{' '}
                    <span className="text-sm font-semibold text-[#0F766E]">{t.common.wibSuffix}</span>
                  </span>
                </div>
                <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-3 px-5 pt-3.5 pb-4 text-[0.9375rem]">
                  <dt className="text-stone-500">{t.checkin.nameShort}</dt>
                  <dd className="font-semibold">{checkedInVisit.name}</dd>
                  <dt className="text-stone-500">{t.checkin.hostLabelShort}</dt>
                  <dd className="font-semibold">
                    {checkedInVisit.host}
                    {hostDept && <span className="font-normal text-stone-500"> · {hostDept}</span>}
                  </dd>
                  <dt className="text-stone-500">{t.checkin.purposeSummaryLabel}</dt>
                  <dd>
                    <span className="inline-block rounded-full bg-brand px-2.5 py-0.5 text-[0.8125rem] font-semibold text-white">
                      {checkedInVisit.purpose}
                    </span>
                  </dd>
                  <dt className="text-stone-500">{t.checkin.groupLabel}</dt>
                  <dd className="font-semibold">
                    {checkedInVisit.peopleCount} {checkedInVisit.peopleCount === 1 ? t.common.personUnit : t.common.peopleUnit}
                  </dd>
                  <dt className="text-stone-500">{t.checkin.companyShort}</dt>
                  <dd className="font-semibold">{checkedInVisit.company}</dd>
                </dl>
              </div>

              {editingVisit && (
                <form onSubmit={handleSaveEditVisit} className="rounded-[14px] border border-stone-200 bg-white p-5 space-y-4">
                  {editError && <ErrorBanner message={editError} />}
                  <HostPurposeFields
                    idPrefix="edit-my-visit"
                    size="large"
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
                      className="flex-1 h-12 rounded-xl border border-stone-300 bg-white text-[0.9375rem] font-semibold text-stone-700 hover:bg-stone-50"
                    >
                      {t.common.cancel}
                    </button>
                    <button
                      type="submit"
                      disabled={editSaving}
                      className="flex-1 h-12 rounded-xl bg-brand hover:bg-brand-hover text-[0.9375rem] font-semibold text-white disabled:opacity-60"
                    >
                      {editSaving ? t.common.saving : t.checkin.saveChanges}
                    </button>
                  </div>
                </form>
              )}

              <div className="flex flex-col gap-2.5">
                {canEdit && !editingVisit && (
                  <>
                    <button
                      type="button"
                      onClick={openEditVisit}
                      className="h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border-[1.5px] border-[#0F766E] bg-white text-base font-semibold text-[#0F766E] hover:bg-[#F0FDFA]"
                    >
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                      {t.checkin.changeVisit}
                    </button>
                    {editableUntil && (
                      <div className="text-center text-[0.8125rem] text-stone-500">
                        {t.checkin.editableUntil.replace('{time}', formatWibTime(editableUntil))}
                      </div>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={handleForget}
                  className="self-center inline-flex items-center gap-2 px-3 py-2.5 text-[0.9375rem] font-semibold text-brand hover:underline"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  {t.checkin.notYou}
                </button>
              </div>
            </section>
          ) : (
            /* Visitor check-in form */
            <div className="flex flex-col gap-[18px]">
              <div className="hero relative overflow-hidden rounded-[18px] px-5 pt-[22px] pb-6 shadow-[0_14px_28px_-14px_rgba(15,118,110,.7)]">
                <div aria-hidden="true" className="absolute -right-[34px] -top-[38px] h-[140px] w-[140px] rounded-full bg-white/[.13]" />
                <div aria-hidden="true" className="absolute right-[46px] -bottom-14 h-[110px] w-[110px] rounded-full bg-white/[.09]" />
                <h1 className="relative mb-1.5 text-[1.75rem] font-bold tracking-tight">{t.checkin.title}</h1>
                <p className="relative max-w-[290px] text-[0.9375rem] leading-relaxed text-white/90">{t.checkin.heroBody}</p>
              </div>

              {/* Been here before: look up by phone + name */}
              <div className="rounded-xl border border-[#BBF7D0] bg-gradient-to-r from-[#DCFCE7] to-[#E0F2FE]">
                <button
                  type="button"
                  aria-expanded={lookupOpen}
                  onClick={() => {
                    setLookupOpen((v) => !v);
                    setLookupMsg(null);
                  }}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-[0.9375rem] font-semibold text-[#14532D]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <History className="h-[18px] w-[18px]" aria-hidden="true" />
                    {t.checkin.lookupToggle}
                  </span>
                  {lookupOpen ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
                </button>
                {lookupOpen && (
                  <form onSubmit={handleLookupSubmit} className="px-4 pb-4 pt-1 space-y-3">
                    <p className="text-[0.8125rem] text-[#166534]">{t.checkin.lookupTitle}</p>
                    <label className="block text-sm font-semibold text-stone-800">
                      {t.checkin.lookupPhoneLabel}
                      <input
                        id="lookup-phone"
                        type="tel"
                        autoComplete="tel"
                        inputMode="tel"
                        value={lookupPhone}
                        onChange={(e) => setLookupPhone(e.target.value)}
                        placeholder={t.checkin.phonePlaceholder}
                        className={`${input()} mt-1.5`}
                      />
                    </label>
                    <label className="block text-sm font-semibold text-stone-800">
                      {t.checkin.lookupNameLabel}
                      <input
                        id="lookup-name"
                        type="text"
                        autoComplete="name"
                        value={lookupName}
                        onChange={(e) => setLookupName(e.target.value)}
                        placeholder={t.checkin.namePlaceholder}
                        className={`${input()} mt-1.5`}
                      />
                    </label>
                    {lookupMsg && (
                      <p role="status" className={`text-[0.8125rem] font-medium ${lookupMsg.type === 'found' ? 'text-[#166534]' : 'text-red-600'}`}>
                        {lookupMsg.text}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={lookupLoading}
                      className="w-full h-12 rounded-xl bg-[#14532D] hover:bg-[#052E16] text-[0.9375rem] font-semibold text-white disabled:opacity-60"
                    >
                      {lookupLoading ? t.checkin.lookupSearching : t.checkin.lookupButton}
                    </button>
                  </form>
                )}
              </div>

              {submitError && <ErrorBanner message={submitError} />}

              <form onSubmit={handleCheckinSubmit} noValidate className="flex flex-col gap-[18px]">
                <section className="rounded-[14px] border border-[#BBF7D0] border-t-4 border-t-[#16A34A] bg-white p-5 space-y-4 shadow-[0_8px_20px_-12px_rgba(22,101,52,.35)]">
                  <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-[.06em] text-[#166534]">
                    <span className="h-7 w-7 rounded-lg bg-brand text-white flex items-center justify-center">
                      <UserRound className="h-4 w-4" aria-hidden="true" />
                    </span>
                    {t.checkin.sectionYou}
                  </div>
                  <label className="block text-sm font-semibold text-stone-900">
                    <span className="block mb-1.5">{t.checkin.nameLabel}</span>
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
                      className={input(fieldErrors.name)}
                    />
                    {fieldError(fieldErrors.name)}
                  </label>
                  <label className="block text-sm font-semibold text-stone-900">
                    <span className="block mb-1.5">{t.checkin.companyLabel}</span>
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
                      className={input(fieldErrors.company)}
                    />
                    {fieldError(fieldErrors.company)}
                  </label>
                  <label className="block text-sm font-semibold text-stone-900">
                    <span className="block mb-1.5">{t.checkin.phoneLabel}</span>
                    <span
                      className={`flex h-12 overflow-hidden rounded-[10px] border bg-white focus-within:border-[#15803D] ${
                        fieldErrors.phone ? 'border-red-500' : 'border-stone-200'
                      }`}
                    >
                      <span className="flex items-center px-3 bg-[#DCFCE7] border-r border-stone-200 font-semibold text-[#166534]">+62</span>
                      <input
                        id="visitor-phone"
                        name="tel"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel-national"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="812 3456 7890"
                        aria-invalid={Boolean(fieldErrors.phone)}
                        className="flex-1 min-w-0 px-3.5 text-base font-normal text-stone-900 placeholder:text-stone-400 focus:outline-none"
                      />
                    </span>
                    {fieldError(fieldErrors.phone)}
                  </label>
                </section>

                <section className="rounded-[14px] border border-[#BAE6FD] border-t-4 border-t-[#0EA5E9] bg-white p-5 space-y-4 shadow-[0_8px_20px_-12px_rgba(2,132,199,.35)]">
                  <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-[.06em] text-[#075985]">
                    <span className="h-7 w-7 rounded-lg bg-gradient-to-br from-[#0EA5E9] to-[#2563EB] text-white flex items-center justify-center">
                      <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                    </span>
                    {t.checkin.sectionVisit}
                  </div>
                  <HostPurposeFields
                    idPrefix="visitor"
                    size="large"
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
                </section>

                <label className="flex items-start gap-3 cursor-pointer select-none rounded-[14px] border border-stone-200 bg-white/80 px-4 py-3.5">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="mt-0.5 h-5 w-5 rounded border-stone-300 shrink-0"
                  />
                  <span>
                    <span className="block text-[0.9375rem] font-semibold text-stone-900">{t.checkin.rememberMe}</span>
                    <span className="mt-0.5 block text-[0.8125rem] leading-relaxed text-stone-500">{t.checkin.retentionNotice}</span>
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="h-14 rounded-[14px] bg-brand hover:bg-brand-hover text-[1.0625rem] font-bold text-white disabled:opacity-60"
                >
                  {submitting ? t.checkin.submitting : t.checkin.submitButton}
                </button>
              </form>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
