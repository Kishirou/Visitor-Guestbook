import React, { useEffect, useState } from 'react';
import { CheckCircle2, Search, UserPlus } from 'lucide-react';
import {
  ApiError,
  createWalkinVisit,
  searchVisitors,
  type VisitorSummary,
} from '../api';
import { ErrorBanner } from '../components/ErrorBanner';
import {
  HostPurposeFields,
  OTHER_HOST_VALUE,
} from '../components/HostPurposeFields';
import { LoadingState } from '../components/LoadingState';
import { useStaff } from '../components/StaffLayout';
import { useToast } from '../components/ToastContext';
import { useI18n } from '../i18n/I18nContext';
import { formatWibDateTime } from '../utils/format';

export function WalkinPage() {
  const { t, lang } = useI18n();
  const { site, handleStaffError } = useStaff();
  const { showToast } = useToast();

  const [mode, setMode] = useState<'search' | 'new'>('search');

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

  const showForm = mode === 'new' || selectedVisitor !== null;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">{t.walkin.title}</h1>
        <p className="mt-1 text-sm text-stone-600">{t.walkin.subtitle}</p>
      </div>

      {/* Mode segmented control */}
      <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1 gap-1">
        <button
          type="button"
          onClick={() => {
            setMode('search');
            resetForm();
          }}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
            mode === 'search'
              ? 'bg-brand text-white'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>{t.walkin.searchTab}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('new');
            resetForm();
          }}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
            mode === 'new'
              ? 'bg-brand text-white'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>{t.walkin.newTab}</span>
        </button>
      </div>

      {lastCheckedInName && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center gap-2.5 text-sm font-medium text-emerald-900"
        >
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" aria-hidden="true" />
          <span>
            {t.walkin.checkedInSuccess.replace('{name}', lastCheckedInName)}
          </span>
        </div>
      )}

      {/* Search panel */}
      {mode === 'search' && !selectedVisitor && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div>
            <label
              htmlFor="walkin-search-input"
              className="block text-sm font-semibold text-stone-800 mb-1.5"
            >
              {t.common.search}
            </label>
            <div className="relative">
              <Search
                className="h-4 w-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="walkin-search-input"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.walkin.searchPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-stone-300 bg-white pl-10 pr-4 py-2.5 text-sm text-stone-900 focus:outline-none focus:border-brand"
              />
            </div>
          </div>

          {searchError && <ErrorBanner message={searchError} />}

          {searching ? (
            <LoadingState rows={3} />
          ) : query.trim().length < 2 ? (
            <p className="text-sm text-stone-500 py-4 text-center">
              {t.walkin.searchHint}
            </p>
          ) : results.length === 0 ? (
            <p className="text-sm text-stone-500 py-4 text-center">
              {t.walkin.noMatches}
            </p>
          ) : (
            <ul className="divide-y divide-stone-200 border border-stone-200 rounded-xl overflow-hidden">
              {results.map((v) => (
                <li key={v.id}>
                  <button
                    type="button"
                    onClick={() => pickVisitor(v)}
                    className="w-full text-left px-4 py-3.5 hover:bg-stone-50 flex items-center justify-between gap-4 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-stone-900 truncate">
                        {v.name}
                      </div>
                      <div className="text-xs text-stone-600 truncate">
                        {v.company}
                        {v.phone ? ` · ${v.phone}` : ''}
                      </div>
                      {v.lastVisitAt && (
                        <div className="mt-0.5 text-xs text-stone-400 tabular-nums">
                          {t.walkin.lastVisitLabel}:{' '}
                          {formatWibDateTime(v.lastVisitAt, lang)}
                        </div>
                      )}
                    </div>
                    <span className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 shrink-0">
                      {t.walkin.selectVisitor}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Check-in form (for New walk-in or selected Returning visitor) */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-sm space-y-4"
        >
          {selectedVisitor && (
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-stone-200">
              <div className="text-sm font-semibold text-stone-900">
                {selectedVisitor.name} — {selectedVisitor.company}
              </div>
              <button
                type="button"
                onClick={() => setSelectedVisitor(null)}
                className="text-xs font-semibold text-brand hover:underline whitespace-nowrap"
              >
                {t.walkin.clearSelection}
              </button>
            </div>
          )}

          {submitError && <ErrorBanner message={submitError} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="walkin-name"
                className="block text-sm font-semibold text-stone-800 mb-1.5"
              >
                {t.checkin.nameLabel}
              </label>
              <input
                id="walkin-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`w-full min-h-[44px] rounded-xl border px-3.5 py-2 text-sm focus:outline-none focus:border-brand ${
                  fieldErrors.name ? 'border-red-500' : 'border-stone-300'
                }`}
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="walkin-company"
                className="block text-sm font-semibold text-stone-800 mb-1.5"
              >
                {t.checkin.companyLabel}
              </label>
              <input
                id="walkin-company"
                type="text"
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className={`w-full min-h-[44px] rounded-xl border px-3.5 py-2 text-sm focus:outline-none focus:border-brand ${
                  fieldErrors.company ? 'border-red-500' : 'border-stone-300'
                }`}
              />
              {fieldErrors.company && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.company}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="walkin-phone"
              className="block text-sm font-semibold text-stone-800 mb-1.5"
            >
              {t.walkin.phoneOptionalLabel}
            </label>
            <input
              id="walkin-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t.checkin.phonePlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
            />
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

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto min-h-[46px] rounded-xl bg-brand hover:bg-brand-hover px-6 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60"
            >
              {submitting ? t.checkin.submitting : t.walkin.checkInButton}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
