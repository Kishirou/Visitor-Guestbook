import React, { useEffect, useState } from 'react';
import { CheckCircle2, Search, UserPlus } from 'lucide-react';
import {
  ApiError,
  createWalkinVisit,
  searchVisitors,
  type VisitorSummary,
} from '../api';
import { ErrorBanner } from '../components/ErrorBanner';
import { HostPurposeFields, OTHER_HOST_VALUE, initialsOf } from '../components/HostPurposeFields';
import { LoadingState } from '../components/LoadingState';
import { useStaff } from '../components/StaffLayout';
import { useToast } from '../components/ToastContext';
import { useI18n } from '../i18n/I18nContext';
import { formatWibDateTime } from '../utils/format';

export function WalkinPage() {
  const { t, lang } = useI18n();
  const { site, handleStaffError } = useStaff();
  const { showToast } = useToast();

  // Search returning visitors
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<VisitorSummary[]>([]);
  const [selectedVisitor, setSelectedVisitor] = useState<VisitorSummary | null>(null);

  // Shared check-in form state
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedHost, setSelectedHost] = useState('');
  const [hostOtherText, setHostOtherText] = useState('');
  const [purpose, setPurpose] = useState('');
  const [peopleCount, setPeopleCount] = useState(1);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [lastCheckedInName, setLastCheckedInName] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearchError(null);
      return;
    }

    let cancelled = false;
    const handle = window.setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const res = await searchVisitors(trimmed);
        if (!cancelled) setResults(res.items);
      } catch (err) {
        if (!cancelled) setSearchError(handleStaffError(err));
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [query, handleStaffError]);

  const resetForm = () => {
    setSelectedVisitor(null);
    setName('');
    setCompany('');
    setPhone('');
    setSelectedHost('');
    setHostOtherText('');
    setPurpose('');
    setPeopleCount(1);
    setFieldErrors({});
    setSubmitError(null);
  };

  const pickVisitor = (v: VisitorSummary) => {
    setSelectedVisitor(v);
    setName(v.name);
    setCompany(v.company);
    setPhone(v.phone ?? '');
    const lastHost = v.lastHost ?? '';
    const isKnown = site.hosts.some((h) => h.name === lastHost);
    if (lastHost && !isKnown) {
      setSelectedHost(OTHER_HOST_VALUE);
      setHostOtherText(lastHost);
    } else {
      setSelectedHost(lastHost);
      setHostOtherText('');
    }
    setPurpose(v.lastPurpose ?? site.purposes[0] ?? '');
    setPeopleCount(1);
    setFieldErrors({});
    setSubmitError(null);
    setLastCheckedInName(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setFieldErrors({});

    const hostIsOther = selectedHost === OTHER_HOST_VALUE;
    const hostValue = hostIsOther ? hostOtherText.trim() : selectedHost;

    const localErrors: Record<string, string> = {};
    if (!name.trim()) localErrors.name = t.common.required;
    if (!company.trim()) localErrors.company = t.common.required;
    if (!hostValue) localErrors.host = t.common.required;
    if (!purpose) localErrors.purpose = t.common.required;

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await createWalkinVisit({
        visitorId: selectedVisitor?.id,
        name: name.trim(),
        company: company.trim(),
        phone: phone.trim() || undefined,
        host: hostValue,
        hostIsOther,
        purpose,
        peopleCount,
      });
      const msg = t.walkin.checkedInSuccess.replace('{name}', res.visit.name);
      showToast(msg, 'success');
      setLastCheckedInName(res.visit.name);
      resetForm();
      setQuery('');
      setResults([]);
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        setFieldErrors(err.fields);
        setSubmitError(err.message);
      } else {
        setSubmitError(handleStaffError(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const field = (err?: string) =>
    `w-full h-11 rounded-[10px] border bg-white px-3 text-[0.9375rem] text-stone-900 focus:outline-none focus:border-brand ${
      err ? 'border-red-500' : 'border-stone-200'
    }`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[1.625rem] font-bold tracking-tight text-stone-900">{t.walkin.title}</h1>
        <p className="mt-1 text-[0.9375rem] text-stone-600">{t.walkin.subtitle}</p>
      </div>

      {lastCheckedInName && (
        <div
          role="status"
          className="rounded-xl border border-[#86EFAC] bg-gradient-to-r from-[#DCFCE7] to-[#F0FDF4] px-4 py-3 flex items-center gap-2.5 text-sm font-semibold text-[#14532D]"
        >
          <CheckCircle2 className="h-5 w-5 text-[#16A34A] shrink-0" aria-hidden="true" />
          <span>{t.walkin.checkedInSuccess.replace('{name}', lastCheckedInName)}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-[22px] items-start">
        {/* Find a returning guest */}
        <section className="flex-[2_1_340px] min-w-0 rounded-2xl border border-stone-200 bg-white p-5 space-y-3.5">
          <div className="flex items-center gap-2.5 text-base font-semibold">
            <span className="h-8 w-8 rounded-[10px] bg-gradient-to-br from-[#E0F2FE] to-[#DBEAFE] text-[#0369A1] flex items-center justify-center">
              <Search className="h-4 w-4" aria-hidden="true" />
            </span>
            {t.walkin.searchTitle}
          </div>
          <div className="relative">
            <Search className="h-4 w-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              id="walkin-search-input"
              type="search"
              aria-label={t.walkin.searchTitle}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.walkin.searchPlaceholder}
              className="w-full h-12 rounded-xl border-2 border-[#0EA5E9] bg-white pl-10 pr-24 text-[0.9375rem] text-stone-900 shadow-[0_0_0_4px_rgba(14,165,233,.12)] focus:outline-none"
            />
            {query.trim().length >= 2 && !searching && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-stone-500">
                {t.walkin.resultsCount.replace('{n}', String(results.length))}
              </span>
            )}
          </div>

          {searchError && <ErrorBanner message={searchError} />}

          {searching ? (
            <LoadingState rows={3} />
          ) : query.trim().length < 2 ? (
            <p className="text-sm text-stone-500">{t.walkin.searchHint}</p>
          ) : results.length === 0 ? (
            <p className="text-sm text-stone-500">{t.walkin.noMatches}</p>
          ) : (
            <ul className="space-y-2">
              {results.map((v) => {
                const on = selectedVisitor?.id === v.id;
                return (
                  <li key={v.id}>
                    <button
                      type="button"
                      onClick={() => pickVisitor(v)}
                      className={`w-full text-left rounded-xl border px-3 py-3 flex items-center gap-3 transition-colors ${
                        on
                          ? 'border-[#86EFAC] bg-gradient-to-r from-[#F0FDF4] to-white'
                          : 'border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      <span className="h-10 w-10 shrink-0 rounded-full bg-gradient-to-br from-[#E0F2FE] to-[#BAE6FD] text-[#075985] flex items-center justify-center text-[0.8125rem] font-bold">
                        {initialsOf(v.name)}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block font-semibold text-stone-900 truncate">{v.name}</span>
                        <span className="block text-[0.8125rem] text-stone-600 truncate">
                          {v.company} · {v.phone || '—'}
                        </span>
                        {v.lastVisitAt && (
                          <span className="block text-xs text-stone-400 truncate">
                            {t.walkin.lastShort} {formatWibDateTime(v.lastVisitAt, lang)}
                            {v.lastHost ? `: ${v.lastHost}` : ''}
                            {v.lastPurpose ? ` · ${v.lastPurpose}` : ''}
                          </span>
                        )}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                          on ? 'bg-[#DCFCE7] text-[#166534]' : 'border border-stone-300 bg-white text-stone-700'
                        }`}
                      >
                        {on ? `✓ ${t.walkin.used}` : t.walkin.use}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="text-sm text-stone-600">
            {t.walkin.notFound}{' '}
            <button
              type="button"
              onClick={() => {
                resetForm();
                setName(query.trim());
                window.setTimeout(() => document.getElementById('walkin-name')?.focus(), 0);
              }}
              className="font-semibold text-brand hover:underline"
            >
              {t.walkin.fillAsNew}
            </button>
          </p>
        </section>

        {/* Visit form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex-[3_1_460px] min-w-0 rounded-2xl border border-stone-200 bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-base font-semibold">
              <span className="h-8 w-8 rounded-[10px] bg-gradient-to-br from-[#DCFCE7] to-[#CCFBF1] text-[#166534] flex items-center justify-center">
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              </span>
              {t.walkin.formTitle}
            </div>
            {selectedVisitor && (
              <span className="rounded-full bg-[#E0F2FE] px-2.5 py-0.5 text-xs font-semibold text-[#075985]">
                {t.walkin.prefilled}
              </span>
            )}
          </div>

          {submitError && <ErrorBanner message={submitError} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-sm font-semibold text-stone-800">
              <span className="block mb-1.5">{t.checkin.nameLabel}</span>
              <input
                id="walkin-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={field(fieldErrors.name)}
              />
              {fieldErrors.name && <span className="mt-1 block text-xs font-medium text-red-600">{fieldErrors.name}</span>}
            </label>
            <label className="block text-sm font-semibold text-stone-800">
              <span className="block mb-1.5">{t.checkin.companyLabel}</span>
              <input
                id="walkin-company"
                type="text"
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className={field(fieldErrors.company)}
              />
              {fieldErrors.company && <span className="mt-1 block text-xs font-medium text-red-600">{fieldErrors.company}</span>}
            </label>
            <label className="block text-sm font-semibold text-stone-800 sm:col-span-2">
              <span className="block mb-1.5">{t.walkin.phoneOptionalLabel}</span>
              <input
                id="walkin-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t.checkin.phonePlaceholder}
                className={field()}
              />
            </label>
          </div>

          <HostPurposeFields
            idPrefix="walkin"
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

          <div className="flex justify-end gap-2.5 pt-2 border-t border-stone-100">
            <button
              type="button"
              onClick={resetForm}
              className="h-11 rounded-[10px] border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-700 hover:bg-stone-100"
            >
              {t.walkin.clearForm}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-11 rounded-[10px] bg-brand hover:bg-brand-hover px-5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {submitting ? t.checkin.submitting : t.walkin.checkInButton}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
