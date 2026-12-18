import { CountUp } from '../components/CountUp';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Plus } from 'lucide-react';
import {
  getDashboard,
  getVisitsExportUrl,
  listInvitations,
  listTodayVisits,
  listVisits,
  type DashboardStats,
  type Invitation,
  type Visit,
  type VisitType,
} from '../api';
import { ErrorBanner } from '../components/ErrorBanner';
import { InvitationStatusLabel } from '../components/InvitationStatusLabel';
import { LoadingState } from '../components/LoadingState';
import { useStaff } from '../components/StaffLayout';
import { VisitTypeBadge } from '../components/VisitTypeBadge';
import { useI18n } from '../i18n/I18nContext';
import { formatWibDateTime, formatWibLongDate, formatWibTime, todayYmdJakarta } from '../utils/format';

const TYPE_ORDER: VisitType[] = ['self', 'returning', 'invited', 'operator'];
const TYPE_BAR: Record<VisitType, string> = {
  self: 'linear-gradient(90deg,#16A34A,#22C55E)',
  returning: 'linear-gradient(90deg,#0EA5E9,#38BDF8)',
  invited: 'linear-gradient(90deg,#7C3AED,#A78BFA)',
  operator: 'linear-gradient(90deg,#C026D3,#E879F9)',
};
const TYPE_DOT: Record<VisitType, string> = {
  self: '#16A34A',
  returning: '#0EA5E9',
  invited: '#7C3AED',
  operator: '#C026D3',
};

export function AdminDashboardPage() {
  const { t, lang } = useI18n();
  const { handleStaffError } = useStaff();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [latest, setLatest] = useState<Visit[]>([]);
  const [today, setToday] = useState<Visit[]>([]);
  const [invites, setInvites] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dash, visitsRes, todayRes, invRes] = await Promise.all([
        getDashboard(),
        listVisits({ page: 1, pageSize: 10 }),
        listTodayVisits(),
        listInvitations({ page: 1, pageSize: 100 }),
      ]);
      setStats(dash);
      setLatest(visitsRes.items);
      setToday(todayRes.items);
      const ymd = todayYmdJakarta();
      setInvites(
        invRes.items
          .filter((i) => i.validFrom <= ymd && i.validTo >= ymd)
          .slice(0, 8)
      );
    } catch (err) {
      setError(handleStaffError(err));
    } finally {
      setLoading(false);
    }
  }, [handleStaffError]);

  useEffect(() => {
    void load();
  }, [load]);

  const nowIso = new Date().toISOString();
  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[1.625rem] font-bold tracking-tight text-stone-900">{t.dashboard.title}</h1>
        <p className="mt-1 text-[0.9375rem] text-stone-600">{formatWibLongDate(nowIso, lang)}</p>
      </div>
      <div className="flex gap-2.5">
        <a
          href={getVisitsExportUrl({})}
          className="inline-flex items-center gap-2 h-[42px] px-4 rounded-[10px] border border-stone-300 bg-white text-sm font-semibold text-stone-700 hover:bg-stone-100"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          {t.dashboard.exportExcel}
        </a>
        <Link
          to="/admin/invitations?new=1"
          className="inline-flex items-center gap-2 h-[42px] px-4 rounded-[10px] bg-brand hover:bg-brand-hover text-sm font-semibold text-white"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t.dashboard.newInvitation}
        </Link>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="space-y-6">
        {header}
        <div className="rounded-2xl border border-stone-200 bg-white p-6">
          <LoadingState rows={5} />
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="space-y-6">
        {header}
        <ErrorBanner message={error ?? 'Failed to load dashboard'} onRetry={() => void load()} />
      </div>
    );
  }

  const counts = TYPE_ORDER.map((type) => ({ type, n: today.filter((v) => v.type === type).length }));
  const total = today.length;

  return (
    <div className="space-y-[22px]">
      {header}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="stat stat-green">
          <div className="text-sm text-white/90">{t.dashboard.todayLabel}</div>
          <div className="my-0.5 text-[2.125rem] font-bold tracking-tight tabular-nums"><CountUp value={stats.today} /></div>
          <div className="text-[0.8125rem] text-white/85">
            {today.reduce((n, v) => n + v.peopleCount, 0)} {t.common.peopleUnit}
          </div>
        </div>
        <div className="stat stat-blue">
          <div className="text-sm text-white/90">{t.dashboard.weekLabel}</div>
          <div className="my-0.5 text-[2.125rem] font-bold tracking-tight tabular-nums"><CountUp value={stats.week} /></div>
          <div className="text-[0.8125rem] text-white/85">{t.dashboard.weekSub}</div>
        </div>
        <div className="stat stat-violet">
          <div className="text-sm text-white/90">{t.dashboard.monthLabel}</div>
          <div className="my-0.5 text-[2.125rem] font-bold tracking-tight tabular-nums"><CountUp value={stats.month} /></div>
          <div className="text-[0.8125rem] text-white/85">
            {formatWibLongDate(nowIso, lang).split(' ').slice(2).join(' ')}
          </div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white px-5 py-[18px]">
          <div className="text-sm text-stone-500">{t.dashboard.howToday}</div>
          {total === 0 ? (
            <p className="mt-4 text-sm text-stone-500">{t.dashboard.noVisitsToday}</p>
          ) : (
            <>
              <div className="flex h-2.5 my-3.5 overflow-hidden rounded-full bg-stone-100">
                {counts
                  .filter((c) => c.n > 0)
                  .map((c) => (
                    <span key={c.type} style={{ width: `${(c.n / total) * 100}%`, background: TYPE_BAR[c.type] }} />
                  ))}
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-stone-600">
                {counts.map((c) => (
                  <span key={c.type} className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-sm" style={{ background: TYPE_DOT[c.type] }} />
                    {t.visitTypes[c.type]} {c.n}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-[22px] items-start">
        <section className="flex-[3_1_560px] min-w-0 overflow-hidden rounded-2xl border border-stone-200 bg-white">
          <div className="flex items-center justify-between px-4 pt-4 pb-3">
            <h2 className="text-base font-semibold">{t.dashboard.latestTitle}</h2>
            <Link to="/admin/visits" className="text-sm font-semibold text-brand hover:underline">
              {t.dashboard.viewAll}
            </Link>
          </div>
          {latest.length === 0 ? (
            <div className="p-10 text-center text-sm text-stone-500">{t.dashboard.empty}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>
                    <th className="px-4 py-2.5 whitespace-nowrap">{t.dashboard.colTime}</th>
                    <th className="px-4 py-2.5">{t.dashboard.colGuest}</th>
                    <th className="px-4 py-2.5">{t.checkin.hostLabelShort}</th>
                    <th className="px-4 py-2.5">{t.visitsLog.colPurpose}</th>
                    <th className="px-4 py-2.5 text-right">{t.visitsLog.colPeople}</th>
                    <th className="px-4 py-2.5">{t.dashboard.colHow}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAE7] border-t border-[#E5EAE7]">
                  {latest.map((v) => {
                    const isToday = formatWibDateTime(v.checkedInAt, lang).startsWith(
                      formatWibDateTime(nowIso, lang).split(',')[0]
                    );
                    return (
                      <tr key={v.id}>
                        <td className="px-4 py-3.5 font-semibold tabular-nums whitespace-nowrap">
                          {isToday ? formatWibTime(v.checkedInAt) : formatWibDateTime(v.checkedInAt, lang)}
                        </td>
                        <td className="px-4 py-3.5 min-w-[180px]">
                          <div className="font-semibold">{v.name}</div>
                          <div className="text-[0.8125rem] text-stone-500">{v.company}</div>
                        </td>
                        <td className="px-4 py-3.5">{v.host}</td>
                        <td className="px-4 py-3.5">{v.purpose}</td>
                        <td className="px-4 py-3.5 text-right tabular-nums">{v.peopleCount}</td>
                        <td className="px-4 py-3.5">
                          <VisitTypeBadge type={v.type} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="flex-[2_1_300px] min-w-0 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-[0_14px_26px_-20px_rgba(15,23,42,.4)]">
          <div className="flex items-center justify-between px-5 pt-4 pb-3">
            <h2 className="text-base font-semibold">{t.dashboard.todayInvites}</h2>
            <Link to="/admin/invitations" className="text-sm font-semibold text-brand hover:underline">
              {t.dashboard.all}
            </Link>
          </div>
          {invites.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-stone-500">{t.dashboard.noInvitesToday}</p>
          ) : (
            <ul>
              {invites.map((inv) => (
                <li key={inv.id} className="flex items-center gap-3 px-5 py-3 border-t border-[#E5EAE7]">
                  <span className="flex-1 min-w-0">
                    <span className="block truncate text-sm font-semibold">{inv.name}</span>
                    <span className="block truncate text-[0.8125rem] text-stone-500">
                      {inv.company} · {inv.host}
                    </span>
                  </span>
                  <InvitationStatusLabel status={inv.status} />
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
