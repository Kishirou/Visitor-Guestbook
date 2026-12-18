import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { getDashboard, listVisits, type DashboardStats, type Visit } from '../api';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingState } from '../components/LoadingState';
import { useStaff } from '../components/StaffLayout';
import { VisitTypeBadge } from '../components/VisitTypeBadge';
import { useI18n } from '../i18n/I18nContext';
import { formatWibDateTime } from '../utils/format';

export function AdminDashboardPage() {
  const { t, lang } = useI18n();
  const { handleStaffError } = useStaff();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [latest, setLatest] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dash, visitsRes] = await Promise.all([
        getDashboard(),
        listVisits({ page: 1, pageSize: 10 }),
      ]);
      setStats(dash);
      setLatest(visitsRes.items);
    } catch (err) {
      setError(handleStaffError(err));
    } finally {
      setLoading(false);
    }
  }, [handleStaffError]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-stone-900">{t.dashboard.title}</h1>
        <div className="rounded-2xl border border-stone-200 bg-white p-6">
          <LoadingState rows={5} />
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-stone-900">{t.dashboard.title}</h1>
        <ErrorBanner
          message={error ?? 'Failed to load dashboard'}
          onRetry={() => void load()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-stone-900">{t.dashboard.title}</h1>

      {/* Three key counts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="text-xs font-semibold text-stone-500">
            {t.dashboard.todayLabel}
          </div>
          <div className="mt-2 text-3xl font-bold text-stone-900 tabular-nums">
            {stats.today}
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="text-xs font-semibold text-stone-500">
            {t.dashboard.weekLabel}
          </div>
          <div className="mt-2 text-3xl font-bold text-stone-900 tabular-nums">
            {stats.week}
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="text-xs font-semibold text-stone-500">
            {t.dashboard.monthLabel}
          </div>
          <div className="mt-2 text-3xl font-bold text-stone-900 tabular-nums">
            {stats.month}
          </div>
        </div>
      </div>

      {/* 10 latest visits */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-stone-900">
            {t.dashboard.latestTitle}
          </h2>
          <Link
            to="/admin/visits"
            className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline whitespace-nowrap"
          >
            <span>{t.dashboard.viewAll}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {latest.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
            {t.dashboard.empty}
          </div>
        ) : (
          <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600">
                    <th className="px-4 py-3 whitespace-nowrap">
                      {t.visitsLog.colTime}
                    </th>
                    <th className="px-4 py-3">{t.visitsLog.colName}</th>
                    <th className="px-4 py-3">{t.visitsLog.colHost}</th>
                    <th className="px-4 py-3">{t.visitsLog.colPurpose}</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">
                      {t.visitsLog.colPeople}
                    </th>
                    <th className="px-4 py-3 whitespace-nowrap">
                      {t.visitsLog.colType}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {latest.map((v) => (
                    <tr key={v.id} className="hover:bg-stone-50/70">
                      <td className="px-4 py-3 font-mono text-xs text-stone-600 tabular-nums whitespace-nowrap">
                        {formatWibDateTime(v.checkedInAt, lang)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-stone-900">{v.name}</div>
                        <div className="text-xs text-stone-500">{v.company}</div>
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
          </div>
        )}
      </section>
    </div>
  );
}
