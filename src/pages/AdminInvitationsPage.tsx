import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Ban,
  Download,
  Mail,
  Plus,
  Printer,
  Search,
  Send,
  X,
} from 'lucide-react';
import {
  ApiError,
  USE_MOCK,
  cancelInvitation,
  createInvitation,
  downloadSelectedCardsPdf,
  getAdminInvitationCardPdfUrl,
  listInvitations,
  resendInvitation,
  type Invitation,
  type InvitationStatus,
} from '../api';
import { ErrorBanner } from '../components/ErrorBanner';
import {
  HostPurposeFields,
  OTHER_HOST_VALUE,
} from '../components/HostPurposeFields';
import { InvitationStatusLabel } from '../components/InvitationStatusLabel';
import { LoadingState } from '../components/LoadingState';
import { useStaff } from '../components/StaffLayout';
import { useToast } from '../components/ToastContext';
import { useI18n } from '../i18n/I18nContext';
import { formatDateRange, todayYmdJakarta } from '../utils/format';

export function AdminInvitationsPage() {
  const { t, lang } = useI18n();
  const { site, handleStaffError } = useStaff();
  const { showToast, openDownloadUrl } = useToast();

  const [q, setQ] = useState('');
  const [status, setStatus] = useState<InvitationStatus | ''>('');
  const [items, setItems] = useState<Invitation[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [emailWarning, setEmailWarning] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [formOpen, setFormOpen] = useState(false);

  // New invitation form state
  const today = todayYmdJakarta();
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedHost, setSelectedHost] = useState('');
  const [hostOtherText, setHostOtherText] = useState('');
  const [purpose, setPurpose] = useState('');
  const [validFrom, setValidFrom] = useState(today);
  const [validTo, setValidTo] = useState(today);
  const [sendEmail, setSendEmail] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [counts, setCounts] = useState<Record<string, number>>({});
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setFormOpen(true);
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!formOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFormOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [formOpen]);

  const loadCounts = useCallback(async () => {
    const statuses: (InvitationStatus | '')[] = ['', 'waiting', 'used', 'expired', 'cancelled'];
    try {
      const res = await Promise.all(statuses.map((st) => listInvitations({ status: st, page: 1, pageSize: 1 })));
      setCounts(Object.fromEntries(statuses.map((st, i) => [st || 'all', res[i]!.total])));
    } catch {
      setCounts({});
    }
  }, []);

  useEffect(() => {
    void loadCounts();
  }, [loadCounts, items]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listInvitations({ q, status, page: 1, pageSize: 50 });
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(handleStaffError(err));
    } finally {
      setLoading(false);
    }
  }, [q, status, handleStaffError]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === items.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((i) => i.id));
    }
  };

  const handleDownloadSelected = async () => {
    if (selectedIds.length === 0) return;
    if (USE_MOCK) {
      showToast(t.common.mockDownloadToast, 'info');
      return;
    }
    try {
      await downloadSelectedCardsPdf(selectedIds);
    } catch (err) {
      showToast(handleStaffError(err), 'error');
    }
  };

  const resetForm = () => {
    const tdy = todayYmdJakarta();
    setName('');
    setCompany('');
    setEmail('');
    setPhone('');
    setSelectedHost('');
    setHostOtherText('');
    setPurpose('');
    setValidFrom(tdy);
    setValidTo(tdy);
    setSendEmail(false);
    setFormError(null);
    setFieldErrors({});
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    setEmailWarning(null);

    const hostIsOther = selectedHost === OTHER_HOST_VALUE;
    const hostValue = hostIsOther ? hostOtherText.trim() : selectedHost;

    const localErrs: Record<string, string> = {};
    if (!name.trim()) localErrs.name = t.common.required;
    if (!company.trim()) localErrs.company = t.common.required;
    if (!hostValue) localErrs.host = t.common.required;
    if (!purpose) localErrs.purpose = t.common.required;
    if (sendEmail && !email.trim()) localErrs.email = t.common.required;

    if (Object.keys(localErrs).length > 0) {
      setFieldErrors(localErrs);
      return;
    }

    setCreating(true);
    try {
      const res = await createInvitation({
        name: name.trim(),
        company: company.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        host: hostValue,
        hostIsOther,
        purpose,
        validFrom,
        validTo,
        sendEmail,
      });
      setItems((prev) => [res.invitation, ...prev]);
      setTotal((prev) => prev + 1);
      showToast(t.invitationsAdmin.createdSuccess, 'success');
      resetForm();
      setFormOpen(false);
    } catch (err) {
      if (err instanceof ApiError && err.error === 'email_failed') {
        if (err.invitation) {
          setItems((prev) => [err.invitation!, ...prev]);
          setTotal((prev) => prev + 1);
        } else {
          void load();
        }
        setEmailWarning(
          t.invitationsAdmin.emailFailedBanner.replace('{reason}', err.message)
        );
        resetForm();
        setFormOpen(false);
      } else if (err instanceof ApiError && err.fields) {
        setFieldErrors(err.fields);
        setFormError(err.message);
      } else {
        setFormError(handleStaffError(err));
      }
    } finally {
      setCreating(false);
    }
  };

  const handleResend = async (inv: Invitation) => {
    setEmailWarning(null);
    try {
      const res = await resendInvitation(inv.id);
      setItems((prev) => prev.map((i) => (i.id === inv.id ? res.invitation : i)));
      showToast(t.invitationsAdmin.resentSuccess, 'success');
    } catch (err) {
      if (err instanceof ApiError && err.error === 'email_failed') {
        setEmailWarning(
          t.invitationsAdmin.emailFailedBanner.replace('{reason}', err.message)
        );
      } else {
        showToast(handleStaffError(err), 'error');
      }
    }
  };

  const handleCancel = async (inv: Invitation) => {
    if (!window.confirm(`${t.invitationsAdmin.cancelConfirm}\n${inv.name} — ${inv.company}`)) return;
    try {
      const res = await cancelInvitation(inv.id);
      setItems((prev) => prev.map((i) => (i.id === inv.id ? res.invitation : i)));
      showToast(t.invitationsAdmin.cancelledSuccess, 'success');
    } catch (err) {
      showToast(handleStaffError(err), 'error');
    }
  };

  const statusTabs: { key: InvitationStatus | ''; label: string }[] = [
    { key: '', label: t.common.all },
    { key: 'waiting', label: t.invitationStatus.waiting },
    { key: 'used', label: t.invitationStatus.used },
    { key: 'expired', label: t.invitationStatus.expired },
    { key: 'cancelled', label: t.invitationStatus.cancelled },
  ];

  return (
    <div className="space-y-[22px]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.625rem] font-bold tracking-tight text-stone-900">{t.invitationsAdmin.title}</h1>
          <p className="mt-1 text-[0.9375rem] text-stone-600">{t.invitationsAdmin.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={handleDownloadSelected}
            className="inline-flex items-center gap-2 h-[42px] px-4 rounded-[10px] border border-stone-300 bg-white text-sm font-semibold text-stone-700 hover:bg-stone-100 disabled:text-stone-400 disabled:hover:bg-white"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            {t.invitationsAdmin.printSelected.replace('{n}', String(selectedIds.length))}
          </button>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-2 h-[42px] px-4 rounded-[10px] bg-brand hover:bg-brand-hover text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t.invitationsAdmin.newInvitation}
          </button>
        </div>
      </div>

      {emailWarning && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3.5 flex items-start justify-between gap-3 text-sm text-amber-950"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{emailWarning}</span>
          </div>
          <button
            type="button"
            onClick={() => setEmailWarning(null)}
            aria-label={t.common.close}
            className="text-amber-800 hover:text-amber-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-[22px] items-start">
      <section className="flex-[3_1_560px] min-w-0 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-[0_14px_26px_-20px_rgba(15,23,42,.4)]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex flex-wrap gap-2" role="group" aria-label={t.invitationsAdmin.colStatus}>
            {statusTabs.map((tab) => {
              const on = status === tab.key;
              return (
                <button
                  key={tab.key || 'all'}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setStatus(tab.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[0.8125rem] ${
                    on ? 'bg-brand text-white font-semibold' : 'border border-stone-200 bg-white text-stone-700 font-medium hover:bg-stone-50'
                  }`}
                >
                  {tab.label}
                  {counts[tab.key || 'all'] !== undefined && (
                    <span className={on ? 'opacity-85' : 'text-stone-500'}>{counts[tab.key || 'all']}</span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="relative w-full sm:w-[240px]">
            <Search className="h-4 w-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              id="inv-search"
              type="search"
              aria-label={t.common.search}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.invitationsAdmin.searchShort}
              className="w-full h-11 rounded-[10px] border border-stone-200 pl-9 pr-3 text-[0.9375rem] focus:outline-none focus:border-brand"
            />
          </div>
        </div>
      {loading ? (
        <div className="p-6">
          <LoadingState rows={5} />
        </div>
      ) : error ? (
        <div className="p-4"><ErrorBanner message={error} onRetry={() => void load()} /></div>
      ) : items.length === 0 ? (
        <div className="p-12 text-center text-sm text-stone-500">{t.invitationsAdmin.empty}</div>
      ) : (
        <div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600">
                  <th className="px-4 py-3 w-10">
                    <input
                      type="checkbox"
                      aria-label={t.common.all}
                      checked={
                        items.length > 0 && selectedIds.length === items.length
                      }
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-stone-300 accent-teal-700"
                    />
                  </th>
                  <th className="px-4 py-3">{t.invitationsAdmin.colGuest}</th>
                  <th className="px-4 py-3 whitespace-nowrap">
                    {t.invitationsAdmin.colDates}
                  </th>
                  <th className="px-4 py-3 whitespace-nowrap">
                    {t.invitationsAdmin.colStatus}
                  </th>
                  <th className={`px-4 py-3 whitespace-nowrap ${formOpen ? 'hidden' : 'hidden xl:table-cell'}`}>
                    {t.invitationsAdmin.colEmail}
                  </th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    {t.invitationsAdmin.colActions}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {items.map((inv) => (
                  <tr key={inv.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Select ${inv.name}`}
                        checked={selectedIds.includes(inv.id)}
                        onChange={() => toggleSelect(inv.id)}
                        className="h-4 w-4 rounded border-stone-300 accent-teal-700"
                      />
                    </td>
                    <td className="px-4 py-3 min-w-[200px]">
                      <div className="font-semibold text-stone-900">{inv.name}</div>
                      <div className="text-[0.8125rem] text-stone-500">{inv.company}</div>
                      <div className="text-[0.8125rem] text-stone-500">
                        → {inv.host} · {inv.purpose}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[0.8125rem] text-stone-700 tabular-nums whitespace-nowrap">
                      {formatDateRange(inv.validFrom, inv.validTo, lang)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <InvitationStatusLabel status={inv.status} />
                    </td>
                    <td className={`px-4 py-3 text-xs text-stone-600 ${formOpen ? 'hidden' : 'hidden xl:table-cell'}`}>
                      {inv.email ? (
                        <div>
                          <div className="truncate max-w-[180px]">{inv.email}</div>
                          <div className="text-stone-400">
                            {inv.emailSentAt
                              ? t.invitationsAdmin.emailSent
                              : t.invitationsAdmin.notSent}
                          </div>
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title={t.invitationsAdmin.downloadCard}
                          aria-label={`${t.invitationsAdmin.downloadCard} ${inv.name}`}
                          onClick={() =>
                            openDownloadUrl(getAdminInvitationCardPdfUrl(inv.id))
                          }
                          className="rounded-lg border border-stone-200 p-1.5 text-stone-700 hover:bg-stone-100"
                        >
                          <Download className="h-4 w-4" aria-hidden="true" />
                        </button>
                        {inv.email && inv.status === 'waiting' && (
                          <button
                            type="button"
                            title={t.invitationsAdmin.resendEmail}
                            aria-label={`${t.invitationsAdmin.resendEmail} ${inv.name}`}
                            onClick={() => void handleResend(inv)}
                            className="rounded-lg border border-stone-200 p-1.5 text-stone-700 hover:bg-stone-100"
                          >
                            <Send className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                        {inv.status === 'waiting' && (
                          <button
                            type="button"
                            title={t.invitationsAdmin.cancelInvite}
                            aria-label={`${t.invitationsAdmin.cancelInvite} ${inv.name}`}
                            onClick={() => void handleCancel(inv)}
                            className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                          >
                            <Ban className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-[#E5EAE7] bg-stone-50/60 text-[0.8125rem] text-stone-500">
            <span>{t.invitationsAdmin.selectedCount.replace('{n}', String(selectedIds.length))}</span>
            <span>{t.invitationsAdmin.legend}</span>
          </div>
        </div>
      )}
      </section>

      {/* New invitation modal */}
      {formOpen && (
        <aside
          aria-labelledby="new-inv-title"
          className="flex-[2_1_360px] min-w-0 rounded-2xl border border-[#BBF7D0] bg-gradient-to-b from-white to-[#F7FDF9] p-5 shadow-[0_18px_34px_-18px_rgba(22,101,52,.5)]"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 id="new-inv-title" className="flex items-center gap-2.5 text-base font-semibold text-stone-900">
                <span className="h-8 w-8 rounded-[10px] bg-gradient-to-br from-[#EDE9FE] to-[#DDD6FE] text-[#6D28D9] flex items-center justify-center">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </span>
                {t.invitationsAdmin.formTitle}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label={t.common.close}
                title={t.invitationsAdmin.escHint}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && <ErrorBanner message={formError} />}

            <form onSubmit={handleCreate} noValidate className="space-y-4">
              <div className="grid grid-cols-1 gap-3.5">
                <div>
                  <label
                    htmlFor="inv-name"
                    className="block text-sm font-semibold text-stone-800 mb-1"
                  >
                    {t.checkin.nameLabel}
                  </label>
                  <input
                    id="inv-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={`w-full h-11 rounded-[10px] border bg-white px-3 text-[0.9375rem] focus:outline-none focus:border-brand ${
                      fieldErrors.name ? 'border-red-500' : 'border-stone-200'
                    }`}
                  />
                  {fieldErrors.name && (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="inv-company"
                    className="block text-sm font-semibold text-stone-800 mb-1"
                  >
                    {t.checkin.companyLabel}
                  </label>
                  <input
                    id="inv-company"
                    type="text"
                    required
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    className={`w-full h-11 rounded-[10px] border bg-white px-3 text-[0.9375rem] focus:outline-none focus:border-brand ${
                      fieldErrors.company ? 'border-red-500' : 'border-stone-200'
                    }`}
                  />
                  {fieldErrors.company && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.company}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="inv-email"
                    className="block text-sm font-semibold text-stone-800 mb-1"
                  >
                    {t.invitationsAdmin.emailLabel}
                  </label>
                  <input
                    id="inv-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`w-full h-11 rounded-[10px] border bg-white px-3 text-[0.9375rem] focus:outline-none focus:border-brand ${
                      fieldErrors.email ? 'border-red-500' : 'border-stone-200'
                    }`}
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="inv-phone"
                    className="block text-sm font-semibold text-stone-800 mb-1"
                  >
                    {t.invitationsAdmin.phoneLabel}
                  </label>
                  <input
                    id="inv-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full h-11 rounded-[10px] border border-stone-200 bg-white px-3 text-[0.9375rem] focus:outline-none focus:border-brand"
                  />
                </div>
              </div>

              <HostPurposeFields
                idPrefix="inv"
                hosts={site.hosts}
                purposes={site.purposes}
                selectedHost={selectedHost}
                hostOtherText={hostOtherText}
                onSelectHost={setSelectedHost}
                onChangeHostOtherText={setHostOtherText}
                purpose={purpose}
                onChangePurpose={setPurpose}
                showPeople={false}
                hostError={fieldErrors.host}
                purposeError={fieldErrors.purpose}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="inv-valid-from"
                    className="block text-sm font-semibold text-stone-800 mb-1"
                  >
                    {t.invitationsAdmin.validFromLabel}
                  </label>
                  <input
                    id="inv-valid-from"
                    type="date"
                    required
                    value={validFrom}
                    onChange={(e) => setValidFrom(e.target.value)}
                    className={`w-full h-11 rounded-[10px] border bg-white px-3 text-[0.9375rem] focus:outline-none focus:border-brand ${
                      fieldErrors.validFrom ? 'border-red-500' : 'border-stone-200'
                    }`}
                  />
                </div>
                <div>
                  <label
                    htmlFor="inv-valid-to"
                    className="block text-sm font-semibold text-stone-800 mb-1"
                  >
                    {t.invitationsAdmin.validToLabel}
                  </label>
                  <input
                    id="inv-valid-to"
                    type="date"
                    required
                    value={validTo}
                    onChange={(e) => setValidTo(e.target.value)}
                    className={`w-full h-11 rounded-[10px] border bg-white px-3 text-[0.9375rem] focus:outline-none focus:border-brand ${
                      fieldErrors.validTo ? 'border-red-500' : 'border-stone-200'
                    }`}
                  />
                  {fieldErrors.validTo && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.validTo}
                    </p>
                  )}
                </div>
              </div>

              <label className={`flex items-start gap-3 cursor-pointer rounded-xl border px-3.5 py-3 ${sendEmail ? 'border-[#86EFAC] bg-[#F0FDF4]' : 'border-stone-200 bg-white'}`}>
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  className="mt-0.5 h-[18px] w-[18px] rounded border-stone-300"
                />
                <span>
                  <span className="block text-sm font-semibold text-stone-900">{t.invitationsAdmin.sendNow}</span>
                  <span className="block text-[0.8125rem] text-stone-600">{t.invitationsAdmin.sendNowHint}</span>
                </span>
              </label>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-xl bg-brand hover:bg-brand-hover px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {creating ? t.common.saving : sendEmail ? t.invitationsAdmin.createAndSend : t.invitationsAdmin.saveOnly}
                </button>
              </div>
            </form>
          </div>
        </aside>
      )}
      </div>
    </div>
  );
}
