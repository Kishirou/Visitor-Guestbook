import { useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Minus, Plus, Search, X } from 'lucide-react';
import type { Host } from '../api/types';
import { useI18n } from '../i18n/I18nContext';

export const OTHER_HOST_VALUE = '__other__';

/** Type-ahead shows at most this many matching hosts, so a long list never gets in the way. */
const MAX_MATCHES = 5;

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
  /** "large" for the visitor's phone form: bigger touch targets. */
  size?: 'normal' | 'large';
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

function fold(s: string): string {
  return s.toLocaleLowerCase('id').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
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
  size = 'normal',
}: HostPurposeFieldsProps) {
  const { t } = useI18n();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const isOther = selectedHost === OTHER_HOST_VALUE;
  const chosen = !isOther ? hosts.find((h) => h.name === selectedHost) : undefined;
  const big = size === 'large';
  const fieldH = big ? 'h-[52px] text-base' : 'h-11 text-[0.9375rem]';

  const matches = useMemo(() => {
    const q = fold(query.trim());
    const list = q
      ? hosts.filter((h) => fold(h.name).includes(q) || fold(h.department).includes(q))
      : hosts;
    // Names that start with the typed text come first.
    return [...list]
      .sort((a, b) => Number(!fold(a.name).startsWith(q)) - Number(!fold(b.name).startsWith(q)))
      .slice(0, MAX_MATCHES);
  }, [hosts, query]);

  // The last option is always "Other": type any name.
  const optionCount = matches.length + 1;

  const pickHost = (h: Host) => {
    onSelectHost(h.name);
    setQuery('');
    setOpen(false);
  };
  const pickOther = () => {
    onSelectHost(OTHER_HOST_VALUE);
    if (query.trim()) onChangeHostOtherText(query.trim());
    setQuery('');
    setOpen(false);
  };
  const clear = () => {
    onSelectHost('');
    onChangeHostOtherText('');
    setQuery('');
    setOpen(true);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (a + 1) % optionCount);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (a - 1 + optionCount) % optionCount);
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      if (active < matches.length) pickHost(matches[active]!);
      else pickOther();
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const hostBorder = hostError ? 'border-red-500' : 'border-stone-200';

  return (
    <div className="space-y-4">
      {/* Who are they visiting: type-ahead over the host list, or "Other" */}
      <div>
        <label htmlFor={`${idPrefix}-host`} className="block text-sm font-semibold text-stone-800 mb-1.5">
          {t.checkin.hostLabel}
        </label>

        {chosen || isOther ? (
          <div
            className={`flex items-center gap-2.5 rounded-xl border bg-white px-2.5 ${fieldH} ${
              hostError && isOther && !hostOtherText.trim() ? 'border-red-500' : 'border-[#86EFAC]'
            } shadow-[0_0_0_3px_rgba(22,163,74,.10)]`}
          >
            <span
              aria-hidden="true"
              className="h-8 w-8 shrink-0 rounded-full bg-gradient-to-br from-[#BBF7D0] to-[#99F6E4] text-[#065F46] flex items-center justify-center text-xs font-bold"
            >
              {chosen ? initialsOf(chosen.name) : '?'}
            </span>
            {chosen ? (
              <span id={`${idPrefix}-host`} className="flex-1 min-w-0 truncate font-semibold text-stone-900">
                {chosen.name}
                <span className="font-normal text-stone-500"> · {chosen.department}</span>
              </span>
            ) : (
              <input
                id={`${idPrefix}-host`}
                type="text"
                autoFocus={!hostOtherText}
                value={hostOtherText}
                onChange={(e) => onChangeHostOtherText(e.target.value)}
                placeholder={t.checkin.hostOtherPlaceholder}
                aria-label={t.checkin.hostOtherLabel}
                className="flex-1 min-w-0 bg-transparent font-medium text-stone-900 placeholder:text-stone-400 focus:outline-none"
              />
            )}
            {isOther && (
              <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-xs font-semibold text-stone-600">
                {t.common.other}
              </span>
            )}
            <button
              type="button"
              onClick={clear}
              aria-label={t.checkin.changeHost}
              className="shrink-0 h-8 w-8 flex items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" aria-hidden="true" />
            <input
              ref={inputRef}
              id={`${idPrefix}-host`}
              type="text"
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-invalid={Boolean(hostError)}
              autoComplete="off"
              value={query}
              placeholder={t.checkin.hostSearchPlaceholder}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
                setOpen(true);
              }}
              onFocus={() => {
                setOpen(true);
                // On a phone, make room for the list under the field.
                if (big) window.setTimeout(() => inputRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 250);
              }}
              onBlur={() => window.setTimeout(() => setOpen(false), 150)}
              onKeyDown={onKeyDown}
              className={`w-full rounded-xl border bg-white pl-9 pr-9 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-brand ${fieldH} ${hostBorder}`}
            />
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" aria-hidden="true" />
            {open && (
              <ul
                id={listId}
                role="listbox"
                className="absolute z-20 mt-1.5 w-full overflow-hidden rounded-xl border border-stone-200 bg-white py-1 shadow-[0_18px_36px_-16px_rgba(15,23,42,.45)]"
              >
                {matches.map((h, i) => (
                  <li
                    key={`${h.name}-${h.department}`}
                    role="option"
                    aria-selected={i === active}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pickHost(h);
                    }}
                    onMouseEnter={() => setActive(i)}
                    className={`flex items-center gap-2.5 px-3 py-2 cursor-pointer ${i === active ? 'bg-[#E6EFEA]' : ''}`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-7 w-7 shrink-0 rounded-full bg-gradient-to-br from-[#BBF7D0] to-[#99F6E4] text-[#065F46] flex items-center justify-center text-[0.6875rem] font-bold"
                    >
                      {initialsOf(h.name)}
                    </span>
                    <span className="flex-1 min-w-0 truncate text-sm font-semibold text-stone-900">{h.name}</span>
                    <span className="shrink-0 text-xs text-stone-500">{h.department}</span>
                  </li>
                ))}
                {matches.length === 0 && query.trim() && (
                  <li className="px-3 py-2 text-sm text-stone-500">{t.checkin.hostNoMatch}</li>
                )}
                <li
                  role="option"
                  aria-selected={active === matches.length}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pickOther();
                  }}
                  onMouseEnter={() => setActive(matches.length)}
                  className={`flex items-center gap-2.5 px-3 py-2 border-t border-stone-100 cursor-pointer ${
                    active === matches.length ? 'bg-[#E6EFEA]' : ''
                  }`}
                >
                  <span aria-hidden="true" className="h-7 w-7 shrink-0 rounded-full bg-stone-100 text-stone-500 flex items-center justify-center">
                    <Plus className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-sm text-stone-700">
                    {query.trim() ? (
                      <>
                        {t.common.other}: <b className="font-semibold text-stone-900">{query.trim()}</b>
                      </>
                    ) : (
                      t.checkin.hostOtherOption
                    )}
                  </span>
                </li>
              </ul>
            )}
          </div>
        )}
        {hostError && <p className="mt-1.5 text-xs font-medium text-red-600">{hostError}</p>}
      </div>

      {/* Purpose: one tap */}
      <div>
        <span id={`${idPrefix}-purpose-label`} className="block text-sm font-semibold text-stone-800 mb-2">
          {t.checkin.purposeLabel}
        </span>
        <div role="radiogroup" aria-labelledby={`${idPrefix}-purpose-label`} className="flex flex-wrap gap-2">
          {purposes.map((p) => {
            const on = purpose === p;
            return (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onChangePurpose(p)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 font-medium transition-colors ${
                  big ? 'h-11 text-[0.9375rem]' : 'h-9 text-sm'
                } ${
                  on
                    ? 'border-[#86EFAC] bg-[#E6EFEA] text-[#14532D] font-semibold'
                    : purposeError
                      ? 'border-red-300 bg-white text-stone-700 hover:bg-stone-50'
                      : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                {on && <Check className="h-4 w-4" aria-hidden="true" />}
                {p}
              </button>
            );
          })}
        </div>
        {purposeError && <p className="mt-1.5 text-xs font-medium text-red-600">{purposeError}</p>}
      </div>

      {showPeople && onChangePeopleCount && (
        <div>
          <span id={`${idPrefix}-people-label`} className="block text-sm font-semibold text-stone-800 mb-1.5">
            {t.checkin.peopleLabel}
          </span>
          <div
            role="group"
            aria-labelledby={`${idPrefix}-people-label`}
            className="inline-flex items-center rounded-xl border border-stone-200 bg-white overflow-hidden"
          >
            <button
              type="button"
              onClick={() => onChangePeopleCount(Math.max(1, peopleCount - 1))}
              disabled={peopleCount <= 1}
              aria-label={t.checkin.decreasePeople}
              className={`${big ? 'h-[52px] w-[52px]' : 'h-11 w-12'} flex items-center justify-center text-stone-700 hover:bg-stone-100 disabled:opacity-40 disabled:cursor-not-allowed`}
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-[56px] px-3 text-center text-lg font-bold text-stone-900 tabular-nums border-x border-stone-200">
              {peopleCount}
            </span>
            <button
              type="button"
              onClick={() => onChangePeopleCount(Math.min(50, peopleCount + 1))}
              aria-label={t.checkin.increasePeople}
              className={`${big ? 'h-[52px] w-[52px]' : 'h-11 w-12'} flex items-center justify-center text-[#15803D] hover:bg-[#F0FDF4]`}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {peopleError && <p className="mt-1.5 text-xs font-medium text-red-600">{peopleError}</p>}
        </div>
      )}
    </div>
  );
}
