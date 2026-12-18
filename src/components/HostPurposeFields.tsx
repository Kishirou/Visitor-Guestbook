import { Minus, Plus } from 'lucide-react';
import type { Host } from '../api/types';
import { useI18n } from '../i18n/I18nContext';

export const OTHER_HOST_VALUE = '__other__';

interface HostPurposeFieldsProps {
  idPrefix: string;
  hosts: Host[];
  purposes: string[];
  selectedHost: string;
  hostOtherText: string;
  onSelectHost: (value: string) => void;
  onChangeHostOtherText: (value: string) => void;
  purpose: string;
  onChangePurpose: (value: string) => void;
  peopleCount?: number;
  onChangePeopleCount?: (count: number) => void;
  showPeople?: boolean;
  hostError?: string;
  purposeError?: string;
  peopleError?: string;
}

export function HostPurposeFields({
  idPrefix,
  hosts,
  purposes,
  selectedHost,
  hostOtherText,
  onSelectHost,
  onChangeHostOtherText,
  purpose,
  onChangePurpose,
  peopleCount = 1,
  onChangePeopleCount,
  showPeople = true,
  hostError,
  purposeError,
  peopleError,
}: HostPurposeFieldsProps) {
  const { t } = useI18n();
  const isOther = selectedHost === OTHER_HOST_VALUE;

  return (
    <div className="space-y-4">
      <div>
        <label
          htmlFor={`${idPrefix}-host`}
          className="block text-sm font-semibold text-stone-800 mb-1.5"
        >
          {t.checkin.hostLabel}
        </label>
        <select
          id={`${idPrefix}-host`}
          value={selectedHost}
          onChange={(e) => onSelectHost(e.target.value)}
          aria-invalid={Boolean(hostError)}
          className={`w-full min-h-[44px] rounded-xl border bg-white px-3.5 py-2.5 text-base text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-brand ${
            hostError ? 'border-red-500' : 'border-stone-300'
          }`}
        >
          <option value="">{t.checkin.hostPlaceholder}</option>
          {hosts.map((h) => (
            <option key={`${h.name}-${h.department}`} value={h.name}>
              {h.name} — {h.department}
            </option>
          ))}
          <option value={OTHER_HOST_VALUE}>{t.common.other}</option>
        </select>
        {isOther && (
          <div className="mt-2.5">
            <label
              htmlFor={`${idPrefix}-host-other`}
              className="block text-xs font-medium text-stone-600 mb-1"
            >
              {t.checkin.hostOtherLabel}
            </label>
            <input
              id={`${idPrefix}-host-other`}
              type="text"
              value={hostOtherText}
              onChange={(e) => onChangeHostOtherText(e.target.value)}
              placeholder={t.checkin.hostOtherPlaceholder}
              className={`w-full min-h-[44px] rounded-xl border bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-brand ${
                hostError ? 'border-red-500' : 'border-stone-300'
              }`}
            />
          </div>
        )}
        {hostError && (
          <p className="mt-1.5 text-xs font-medium text-red-600">{hostError}</p>
        )}
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-purpose`}
          className="block text-sm font-semibold text-stone-800 mb-1.5"
        >
          {t.checkin.purposeLabel}
        </label>
        <select
          id={`${idPrefix}-purpose`}
          value={purpose}
          onChange={(e) => onChangePurpose(e.target.value)}
          aria-invalid={Boolean(purposeError)}
          className={`w-full min-h-[44px] rounded-xl border bg-white px-3.5 py-2.5 text-base text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-brand ${
            purposeError ? 'border-red-500' : 'border-stone-300'
          }`}
        >
          <option value="">{t.checkin.purposePlaceholder}</option>
          {purposes.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        {purposeError && (
          <p className="mt-1.5 text-xs font-medium text-red-600">{purposeError}</p>
        )}
      </div>

      {showPeople && onChangePeopleCount && (
        <div>
          <span
            id={`${idPrefix}-people-label`}
            className="block text-sm font-semibold text-stone-800 mb-1.5"
          >
            {t.checkin.peopleLabel}
          </span>
          <div
            role="group"
            aria-labelledby={`${idPrefix}-people-label`}
            className="inline-flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden"
          >
            <button
              type="button"
              onClick={() => onChangePeopleCount(Math.max(1, peopleCount - 1))}
              disabled={peopleCount <= 1}
              aria-label={t.checkin.decreasePeople}
              className="min-h-[44px] min-w-[48px] flex items-center justify-center text-stone-700 hover:bg-stone-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-[56px] text-center text-base font-semibold text-stone-900 tabular-nums px-3">
              {peopleCount}
            </span>
            <button
              type="button"
              onClick={() => onChangePeopleCount(Math.min(50, peopleCount + 1))}
              aria-label={t.checkin.increasePeople}
              className="min-h-[44px] min-w-[48px] flex items-center justify-center text-stone-700 hover:bg-stone-100 transition-colors"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {peopleError && (
            <p className="mt-1.5 text-xs font-medium text-red-600">{peopleError}</p>
          )}
        </div>
      )}
    </div>
  );
}
