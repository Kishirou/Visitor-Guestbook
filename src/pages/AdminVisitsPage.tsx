import { useCallback, useEffect, useState } from 'react';
import { Download, Search } from 'lucide-react';
import {
  getVisitsExportUrl,
  listVisits,
  type Visit,
  type VisitType,
} from '../api';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingState } from '../components/LoadingState';
import { useStaff } from '../components/StaffLayout';
import { useToast } from '../components/ToastContext';
import { VisitEditDrawer } from '../components/VisitEditDrawer';
import { VisitTypeBadge } from '../components/VisitTypeBadge';
import { useI18n } from '../i18n/I18nContext';
import { formatPhone, formatWibDateTime } from '../utils/format';

const PAGE_SIZE = 15;

export function AdminVisitsPage() {
  const { t, lang } = useI18n();
  const { site, handleStaffError } = useStaff();
  const { showToast, openDownloadUrl } = useToast();

  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [type, setType] = useState<VisitType | ''>('');
  const [host, setHost] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<Visit[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedVisit, setSelectedVisit] = useState<Visit | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listVisits({
        q,
        from,
        to,
        type,
        host,
        page,
        pageSize: PAGE_SIZE,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(handleStaffError(err));
    } finally {
      setLoading(false);
    }
  }, [q, from, to, type, host, page, handleStaffError]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const handleUpdated = (updated: Visit) => {
    setItems((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
    setSelectedVisit(null);
    showToast(t.visitsLog.visitUpdated, 'success');
  };

  const handleDeleted = (id: number) => {
    setItems((prev) => prev.filter((v) => v.id !== id));
    setTotal((prev) => Math.max(0, prev - 1));
    setSelectedVisit(null);
    showToast(t.visitsLog.visitDeleted, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[1.625rem] font-bold tracking-tight text-stone-900">{t.visitsLog.title}</h1>
          <p className="mt-1 text-[0.9375rem] text-stone-600 tabular-nums">
            {t.visitsLog.totalResults.replace('{total}', String(total))}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            openDownloadUrl(getVisitsExportUrl({ q, from, to, type, host }))
          }
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 hover:bg-stone-100 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center min-h-[42px]"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>{t.visitsLog.exportExcel}</span>
        </button>
      </div>

      {/* Filters bar */}
      <div className="rounded-2xl border border-stone-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr] gap-3">
        <div className="lg:col-span-2 relative">
          <label htmlFor="visits-search" className="sr-only">
            {t.common.search}
          </label>
          <Search
            className="h-4 w-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            id="visits-search"
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder={t.visitsLog.searchPlaceholder}
            className="w-full h-11 rounded-[10px] border border-stone-200 pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-brand"
          />
        </div>

        <div>
          <label htmlFor="visits-from" className="sr-only">
            {t.visitsLog.fromDate}
          </label>
          <input
            id="visits-from"
            type="date"
            aria-label={t.visitsLog.fromDate}
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
            className="w-full h-11 rounded-[10px] border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:border-brand"
          />
        </div>

        <div>
          <label htmlFor="visits-to" className="sr-only">
            {t.visitsLog.toDate}
          </label>
          <input
            id="visits-to"
            type="date"
            aria-label={t.visitsLog.toDate}
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
            className="w-full h-11 rounded-[10px] border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:border-brand"
          />
        </div>

        <div className="contents">
          <select
            aria-label={t.visitsLog.allTypes}
            value={type}
            onChange={(e) => {
              setType(e.target.value as VisitType | '');
              setPage(1);
            }}
            className="w-full h-11 rounded-[10px] border border-stone-200 bg-white px-2.5 py-2 text-sm focus:outline-none focus:border-brand"
          >
            <option value="">{t.visitsLog.allTypes}</option>
            <option value="self">{t.visitTypes.self}</option>
            <option value="returning">{t.visitTypes.returning}</option>
            <option value="invited">{t.visitTypes.invited}</option>
            <option value="operator">{t.visitTypes.operator}</option>
          </select>

          <select
            aria-label={t.visitsLog.allHosts}
            value={host}
            onChange={(e) => {
              setHost(e.target.value);
              setPage(1);
            }}
            className="w-full h-11 rounded-[10px] border border-stone-200 bg-white px-2.5 py-2 text-sm focus:outline-none focus:border-brand"
          >
            <option value="">{t.visitsLog.allHosts}</option>
            {site.hosts.map((h) => (
              <option key={h.name} value={h.name}>
                {h.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-6">
          <LoadingState rows={6} />
        </div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => void load()} />
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center text-sm text-stone-500">
          {t.visitsLog.empty}
        </div>
      ) : (
        <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600">
                  <th className="px-4 py-3 whitespace-nowrap">{t.visitsLog.colTime}</th>
                  <th className="px-4 py-3">{t.visitsLog.colName}</th>
                  <th className="px-4 py-3">{t.visitsLog.colPhone}</th>
                  <th className="px-4 py-3">{t.visitsLog.colHost}</th>
                  <th className="px-4 py-3">{t.visitsLog.colPurpose}</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    {t.visitsLog.colPeople}
                  </th>
                  <th className="px-4 py-3 whitespace-nowrap">{t.visitsLog.colType}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {items.map((v) => (
                  <tr
                    key={v.id}
                    onClick={() => setSelectedVisit(v)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedVisit(v);
                      }
                    }}
                    className="hover:bg-stone-50 cursor-pointer focus:outline-none focus:bg-teal-50/50"
                  >
                    <td className="px-4 py-3.5 font-semibold tabular-nums whitespace-nowrap">
                      {formatWibDateTime(v.checkedInAt, lang)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-stone-900">{v.name}</div>
                      <div className="text-xs text-stone-500">{v.company}</div>
                    </td>
                    <td className="px-4 py-3.5 text-stone-600 tabular-nums whitespace-nowrap">
                      {formatPhone(v.phone)}
                    </td>
                    <td className="px-4 py-3 text-stone-800">{v.host}</td>
                    <td className="px-4 py-3 text-stone-700">{v.purpose}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-stone-800">
                      {v.peopleCount}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <VisitTypeBadge type={v.type} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-4 border-t border-stone-200 px-4 py-3 text-xs text-stone-600">
              <span className="tabular-nums">
                {t.common.pageOf
                  .replace('{page}', String(page))
                  .replace('{total}', String(totalPages))}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-40"
                >
                  {t.common.previous}
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-40"
                >
                  {t.common.next}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <VisitEditDrawer
        visit={selectedVisit}
        hosts={site.hosts}
        purposes={site.purposes}
        onClose={() => setSelectedVisit(null)}
        onUpdated={handleUpdated}
        onDeleted={handleDeleted}
        onError={handleStaffError}
      />
    </div>
  );
}
