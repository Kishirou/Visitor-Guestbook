import { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { deleteVisit, updateVisit, type Host, type Visit } from '../api';
import { useI18n } from '../i18n/I18nContext';
import { formatWibDateTime } from '../utils/format';
import { ErrorBanner } from './ErrorBanner';
import { VisitTypeBadge } from './VisitTypeBadge';

interface VisitEditDrawerProps {
  visit: Visit | null;
  hosts: Host[];
  purposes: string[];
  onClose: () => void;
  onUpdated: (visit: Visit) => void;
  onDeleted: (id: number) => void;
  onError: (err: unknown) => string;
}

export function VisitEditDrawer({
  visit,
  hosts,
  purposes,
  onClose,
  onUpdated,
  onDeleted,
  onError,
}: VisitEditDrawerProps) {
  const { t, lang } = useI18n();

  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [host, setHost] = useState('');
  const [purpose, setPurpose] = useState('');
  const [peopleCount, setPeopleCount] = useState(1);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visit) {
      setName(visit.name);
      setCompany(visit.company);
      setPhone(visit.phone ?? '');
      setHost(visit.host);
      setPurpose(visit.purpose);
      setPeopleCount(visit.peopleCount);
      setConfirmingDelete(false);
      setError(null);
    }
  }, [visit]);

  if (!visit) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await updateVisit(visit.id, {
        name,
        company,
        phone: phone.trim() || null,
        host,
        purpose,
        peopleCount,
      });
      onUpdated(res.visit);
    } catch (err) {
      setError(onError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError(null);
    try {
      await deleteVisit(visit.id);
      onDeleted(visit.id);
    } catch (err) {
      setError(onError(err));
    } finally {
      setDeleting(false);
    }
  };

  const hostOptions = Array.from(
    new Set([...hosts.map((h) => h.name), visit.host].filter(Boolean))
  );
  const purposeOptions = Array.from(
    new Set([...purposes, visit.purpose].filter(Boolean))
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-visit-title"
      className="fixed inset-0 z-50 flex justify-end"
    >
      <div
        className="modal-backdrop fixed inset-0 bg-stone-900/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="drawer-panel relative z-10 w-full max-w-md bg-white h-full border-l border-stone-200 shadow-2xl flex flex-col">
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4">
          <div>
            <h2 id="edit-visit-title" className="text-base font-bold text-stone-900">
              {t.visitsLog.editDrawerTitle}
            </h2>
            <div className="mt-1 flex items-center gap-2 text-xs text-stone-500">
              <span className="font-mono tabular-nums">
                {formatWibDateTime(visit.checkedInAt, lang)}
              </span>
              <VisitTypeBadge type={visit.type} />
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && <ErrorBanner message={error} />}

          <div>
            <label htmlFor="edit-v-name" className="block text-sm font-medium text-stone-700 mb-1">
              {t.visitsLog.colName}
            </label>
            <input
              id="edit-v-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
            />
          </div>

          <div>
            <label htmlFor="edit-v-company" className="block text-sm font-medium text-stone-700 mb-1">
              {t.visitsLog.colCompany}
            </label>
            <input
              id="edit-v-company"
              type="text"
              required
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
            />
          </div>

          <div>
            <label htmlFor="edit-v-phone" className="block text-sm font-medium text-stone-700 mb-1">
              {t.visitsLog.colPhone}
            </label>
            <input
              id="edit-v-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm font-mono focus:outline-none focus:border-brand"
            />
          </div>

          <div>
            <label htmlFor="edit-v-host" className="block text-sm font-medium text-stone-700 mb-1">
              {t.visitsLog.colHost}
            </label>
            <input
              id="edit-v-host"
              list="edit-host-list"
              required
              value={host}
              onChange={(e) => setHost(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
            />
            <datalist id="edit-host-list">
              {hostOptions.map((h) => (
                <option key={h} value={h} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="edit-v-purpose" className="block text-sm font-medium text-stone-700 mb-1">
              {t.visitsLog.colPurpose}
            </label>
            <select
              id="edit-v-purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
            >
              {purposeOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="edit-v-people" className="block text-sm font-medium text-stone-700 mb-1">
              {t.visitsLog.colPeople}
            </label>
            <input
              id="edit-v-people"
              type="number"
              min={1}
              max={50}
              required
              value={peopleCount}
              onChange={(e) => setPeopleCount(Math.max(1, Number(e.target.value) || 1))}
              className="w-28 rounded-xl border border-stone-300 px-3.5 py-2 text-sm tabular-nums focus:outline-none focus:border-brand"
            />
          </div>

          {(visit.enteredBy || visit.device) && (
            <div className="rounded-xl bg-stone-50 border border-stone-200 px-3.5 py-2.5 text-xs text-stone-600 space-y-1">
              {visit.enteredBy && <div>Petugas / Staff: {visit.enteredBy}</div>}
              {visit.device && <div>Perangkat / Device: {visit.device}</div>}
            </div>
          )}

          <div className="pt-4 border-t border-stone-200 space-y-3">
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-brand hover:bg-brand-hover px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 transition-colors"
            >
              {saving ? t.common.saving : t.common.save}
            </button>

            {!confirmingDelete ? (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 transition-colors"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>{t.visitsLog.deleteVisit}</span>
              </button>
            ) : (
              <div className="rounded-xl border border-red-300 bg-red-50 p-3 space-y-2.5">
                <p className="text-xs font-medium text-red-900">
                  {t.visitsLog.deleteConfirmText}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(false)}
                    className="flex-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDelete}
                    className="flex-1 rounded-lg bg-red-600 hover:bg-red-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {t.common.confirmDelete}
                  </button>
                </div>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
