import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarCheck, Printer, Search } from 'lucide-react';
import { listTodayVisits, type Visit, type VisitType } from '../api';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingState } from '../components/LoadingState';
import { useStaff } from '../components/StaffLayout';
import { VisitTypeBadge } from '../components/VisitTypeBadge';
import { useI18n } from '../i18n/I18nContext';
import { formatWibLongDate, formatWibTime } from '../utils/format';

const TYPES: VisitType[] = ['self', 'returning', 'invited', 'operator'];
const DOT: Record<VisitType, string> = { self: '#16A34A', returning: '#0EA5E9', invited: '#7C3AED', operator: '#C026D3' };

export function TodayPage() {
  const { t, lang } = useI18n();
  const { handleStaffError } = useStaff();

  const [items, setItems] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [type, setType] = useState<VisitType | ''>('');
  const [q, setQ] = useState('');

  const load = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoading(true);
      setError(null);
      try {
        const res = await listTodayVisits();
        setItems(res.items);
      } catch (err) {
        setError(handleStaffError(err));
      } finally {
        setLoading(false);
      }
    },
    [handleStaffError]
  );

  useEffect(() => {
    void load();
    const id = window.setInterval(() => void load(true), 30000);
    return () => window.clearInterval(id);
  }, [load]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items.filter(
      (v) =>
        (!type || v.type === type) &&
        (!needle || v.name.toLowerCase().includes(needle) || v.company.toLowerCase().includes(needle))
    );
  }, [items, type, q]);

  const people = items.reduce((n, v) => n + v.peopleCount, 0);
  const invited = items.filter((v) => v.type === 'invited').length;
  const last = items[0];

  const stat = (cls: string, label: string, value: string, sub: string) => (
    <div className={`stat ${cls} flex-[1_1_180px] !rounded-[14px] !px-[18px] !py-3.5`}>
      <div className="text-[0.8125rem] opacity-90">{label}</div>
      <div className="text-[1.625rem] font-bold tabular-nums">{value}</div>
      <div className="text-xs opacity-90 truncate">{sub}</div>
    </div>
  );

  return (
    <div className="space-y-[22px]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.625rem] font-bold tracking-tight text-stone-900">{t.today.title}</h1>
          <p className="mt-1 text-[0.9375rem] text-stone-600">
            {formatWibLongDate(new Date().toISOString(), lang)} · {t.today.autoRefresh}
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 h-11 px-4 rounded-[10px] border border-stone-300 bg-white text-sm font-semibold text-stone-700 hover:bg-stone-100 print:hidden"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          {t.today.print}
        </button>
      </div>

      <div className="flex flex-wrap gap-3.5 print:hidden">
        {stat('stat-green', t.today.statVisits, String(items.length), formatWibLongDate(new Date().toISOString(), lang))}
        {stat('stat-blue', t.today.statPeople, String(people), t.today.statPeopleSub)}
        {stat('stat-violet', t.today.statInvited, String(invited), t.today.statInvitedSub)}
        {stat('stat-amber', t.today.statLast, last ? formatWibTime(last.checkedInAt) : '—', last?.name ?? '—')}
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 print:hidden">
          <div className="flex flex-wrap gap-2" role="group" aria-label={t.visitsLog.colType}>
            <button
              type="button"
              aria-pressed={type === ''}
              onClick={() => setType('')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[0.8125rem] font-semibold ${
                type === '' ? 'bg-brand text-white' : 'border border-stone-200 bg-white text-stone-700'
              }`}
            >
              {t.common.all} <span className="opacity-80">{items.length}</span>
            </button>
            {TYPES.map((ty) => (
              <button
                key={ty}
                type="button"
                aria-pressed={type === ty}
                onClick={() => setType(type === ty ? '' : ty)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[0.8125rem] font-medium border ${
                  type === ty ? 'border-[#86EFAC] bg-[#E6EFEA] text-[#14532D] font-semibold' : 'border-stone-200 bg-white text-stone-700'
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: DOT[ty] }} />
                {t.visitTypes[ty]} <span className="text-stone-500">{items.filter((v) => v.type === ty).length}</span>
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-[280px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" aria-hidden="true" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.today.searchPlaceholder}
              aria-label={t.today.searchPlaceholder}
              className="w-full h-11 rounded-[10px] border border-stone-200 bg-white pl-9 pr-3 text-[0.9375rem] focus:outline-none focus:border-brand"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-6">
            <LoadingState rows={5} />
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <CalendarCheck className="h-10 w-10 text-stone-300 mx-auto" aria-hidden="true" />
            <p className="text-sm text-stone-500">{t.today.empty}</p>
          </div>
        ) : shown.length === 0 ? (
          <p className="p-10 text-center text-sm text-stone-500">{t.today.noMatch}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th className="px-4 py-2.5 w-[9%]">{t.dashboard.colTime}</th>
                  <th className="px-4 py-2.5">{t.dashboard.colGuest}</th>
                  <th className="px-4 py-2.5">{t.checkin.hostLabelShort}</th>
                  <th className="px-4 py-2.5">{t.visitsLog.colPurpose}</th>
                  <th className="px-4 py-2.5 text-right">{t.visitsLog.colPeople}</th>
                  <th className="px-4 py-2.5">{t.dashboard.colHow}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAE7] border-t border-[#E5EAE7]">
                {shown.map((v) => (
                  <tr key={v.id}>
                    <td className="px-4 py-3.5 font-semibold tabular-nums">{formatWibTime(v.checkedInAt)}</td>
                    <td className="px-4 py-3.5 min-w-[180px]">
                      <div className="font-semibold">{v.name}</div>
                      <div className="text-[0.8125rem] text-stone-500">{v.company}</div>
                    </td>
                    <td className="px-4 py-3.5">{v.host}</td>
                    <td className="px-4 py-3.5">{v.purpose}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums">{v.peopleCount}</td>
                    <td className="px-4 py-3.5">
                      <VisitTypeBadge type={v.type} />
                      {v.enteredBy && <div className="mt-0.5 text-xs text-stone-400">{v.enteredBy}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
