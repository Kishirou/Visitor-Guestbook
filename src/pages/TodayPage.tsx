import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, RotateCw } from 'lucide-react';
import { listTodayVisits, type Visit } from '../api';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingState } from '../components/LoadingState';
import { useStaff } from '../components/StaffLayout';
import { VisitTypeBadge } from '../components/VisitTypeBadge';
import { useI18n } from '../i18n/I18nContext';
import { formatWibTime } from '../utils/format';

export function TodayPage() {
  const { t } = useI18n();
  const { handleStaffError } = useStaff();

  const [items, setItems] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listTodayVisits();
      setItems(res.items);
    } catch (err) {
      setError(handleStaffError(err));
    } finally {
      setLoading(false);
    }
  }, [handleStaffError]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">{t.today.title}</h1>
          <p className="mt-1 text-sm text-stone-600">
            {t.today.subtitle} ·{' '}
            <span className="font-semibold text-stone-900 tabular-nums">
              {t.today.totalCount.replace('{count}', String(items.length))}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center min-h-[40px]"
        >
          <RotateCw className="h-4 w-4" aria-hidden="true" />
          <span>{t.common.refresh}</span>
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-6">
          <LoadingState rows={5} />
        </div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => void load()} />
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center space-y-2">
          <CalendarCheck className="h-10 w-10 text-stone-300 mx-auto" aria-hidden="true" />
          <p className="text-sm font-medium text-stone-600">{t.today.empty}</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600">
                  <th className="px-4 py-3 whitespace-nowrap">{t.today.colTime}</th>
                  <th className="px-4 py-3">{t.today.colVisitor}</th>
                  <th className="px-4 py-3">{t.today.colHost}</th>
                  <th className="px-4 py-3">{t.today.colPurpose}</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    {t.today.colPeople}
                  </th>
                  <th className="px-4 py-3 whitespace-nowrap">{t.today.colType}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {items.map((v) => (
                  <tr key={v.id} className="hover:bg-stone-50/80">
                    <td className="px-4 py-3 font-mono text-xs text-stone-700 tabular-nums whitespace-nowrap">
                      {formatWibTime(v.checkedInAt)} {t.common.wibSuffix}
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
    </div>
  );
}
