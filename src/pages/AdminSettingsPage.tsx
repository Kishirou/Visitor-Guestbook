import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Printer, Send, Trash2 } from 'lucide-react';
import {
  getPosterPdfUrl,
  getSettings,
  sendTestEmail,
  updateSettings,
  type Host,
} from '../api';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingState } from '../components/LoadingState';
import { useStaff } from '../components/StaffLayout';
import { useToast } from '../components/ToastContext';
import { useI18n } from '../i18n/I18nContext';

export function AdminSettingsPage() {
  const { t } = useI18n();
  const { handleStaffError, refreshSite } = useStaff();
  const { showToast, openDownloadUrl } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [siteName, setSiteName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [retentionDays, setRetentionDays] = useState(90);
  const [duplicateWindowMinutes, setDuplicateWindowMinutes] = useState(10);
  const [operatorsCanInvite, setOperatorsCanInvite] = useState(false);

  const [hosts, setHosts] = useState<Host[]>([]);
  const [purposes, setPurposes] = useState<string[]>([]);

  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPassword, setSmtpPassword] = useState('');
  const [smtpFrom, setSmtpFrom] = useState('');

  const [testEmailTo, setTestEmailTo] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const s = await getSettings();
      setSiteName(s.siteName);
      setLogoUrl(s.logoUrl ?? '');
      setRetentionDays(s.retentionDays);
      setDuplicateWindowMinutes(s.duplicateWindowMinutes);
      setOperatorsCanInvite(s.operatorsCanInvite);
      setHosts(s.hosts);
      setPurposes(s.purposes);
      setSmtpHost(s.smtp.host);
      setSmtpPort(s.smtp.port);
      setSmtpSecure(s.smtp.secure);
      setSmtpUser(s.smtp.user);
      setSmtpFrom(s.smtp.from);
      setSmtpPassword('');
    } catch (err) {
      setError(handleStaffError(err));
    } finally {
      setLoading(false);
    }
  }, [handleStaffError]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    try {
      await updateSettings({
        siteName,
        logoUrl: logoUrl.trim() || null,
        retentionDays,
        duplicateWindowMinutes,
        operatorsCanInvite,
        hosts,
        purposes,
        smtp: {
          host: smtpHost,
          port: smtpPort,
          secure: smtpSecure,
          user: smtpUser,
          from: smtpFrom,
          ...(smtpPassword ? { password: smtpPassword } : {}),
        },
      });
      setSmtpPassword('');
      await refreshSite();
      showToast(t.common.savedSuccess, 'success');
    } catch (err) {
      setSaveError(handleStaffError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleTestEmail = async () => {
    setTestError(null);
    setSendingTest(true);
    try {
      await sendTestEmail(testEmailTo);
      showToast(t.settingsAdmin.testEmailSent, 'success');
    } catch (err) {
      setTestError(handleStaffError(err));
    } finally {
      setSendingTest(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-stone-900">{t.settingsAdmin.title}</h1>
        <div className="rounded-2xl border border-stone-200 bg-white p-6">
          <LoadingState rows={6} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-stone-900">{t.settingsAdmin.title}</h1>
        <ErrorBanner message={error} onRetry={() => void load()} />
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-stone-900">{t.settingsAdmin.title}</h1>
        <button
          type="button"
          onClick={() => openDownloadUrl(getPosterPdfUrl())}
          className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 hover:bg-stone-100 transition-colors whitespace-nowrap self-start sm:self-center min-h-[42px]"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          <span>{t.settingsAdmin.printPoster}</span>
        </button>
      </div>

      {saveError && <ErrorBanner message={saveError} />}

      <form onSubmit={handleSave} className="space-y-6">
        {/* General */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-stone-900">
            {t.settingsAdmin.generalSection}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="set-site-name"
                className="block text-sm font-medium text-stone-700 mb-1"
              >
                {t.settingsAdmin.siteNameLabel}
              </label>
              <input
                id="set-site-name"
                type="text"
                required
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label
                htmlFor="set-logo-url"
                className="block text-sm font-medium text-stone-700 mb-1"
              >
                {t.settingsAdmin.logoUrlLabel}
              </label>
              <input
                id="set-logo-url"
                type="url"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder={t.settingsAdmin.logoUrlPlaceholder}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="set-retention"
                className="block text-sm font-medium text-stone-700 mb-1"
              >
                {t.settingsAdmin.retentionDaysLabel}
              </label>
              <input
                id="set-retention"
                type="number"
                min={0}
                value={retentionDays}
                onChange={(e) =>
                  setRetentionDays(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm tabular-nums focus:outline-none focus:border-brand"
              />
              <p className="mt-1 text-xs text-stone-500">
                {t.settingsAdmin.retentionHint}
              </p>
            </div>

            <div>
              <label
                htmlFor="set-dup-window"
                className="block text-sm font-medium text-stone-700 mb-1"
              >
                {t.settingsAdmin.duplicateWindowLabel}
              </label>
              <input
                id="set-dup-window"
                type="number"
                min={0}
                value={duplicateWindowMinutes}
                onChange={(e) =>
                  setDuplicateWindowMinutes(
                    Math.max(0, Number(e.target.value) || 0)
                  )
                }
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm tabular-nums focus:outline-none focus:border-brand"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={operatorsCanInvite}
              onChange={(e) => setOperatorsCanInvite(e.target.checked)}
              className="h-4 w-4 rounded border-stone-300 accent-teal-700"
            />
            <span className="text-sm font-medium text-stone-800">
              {t.settingsAdmin.operatorsCanInviteLabel}
            </span>
          </label>
        </section>

        {/* Hosts list */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-stone-900">
              {t.settingsAdmin.hostsSection}
            </h2>
            <button
              type="button"
              onClick={() =>
                setHosts((prev) => [...prev, { name: '', department: '' }])
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-100"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.settingsAdmin.addHost}</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {hosts.map((h, idx) => (
              <div key={idx} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  aria-label={`${t.settingsAdmin.hostNamePlaceholder} ${idx + 1}`}
                  value={h.name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setHosts((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, name: val } : item
                      )
                    );
                  }}
                  placeholder={t.settingsAdmin.hostNamePlaceholder}
                  className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:border-brand"
                />
                <input
                  type="text"
                  aria-label={`${t.settingsAdmin.hostDeptPlaceholder} ${idx + 1}`}
                  value={h.department}
                  onChange={(e) => {
                    const val = e.target.value;
                    setHosts((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, department: val } : item
                      )
                    );
                  }}
                  placeholder={t.settingsAdmin.hostDeptPlaceholder}
                  className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:border-brand"
                />
                <button
                  type="button"
                  onClick={() =>
                    setHosts((prev) => prev.filter((_, i) => i !== idx))
                  }
                  aria-label={`${t.common.remove} ${h.name || idx + 1}`}
                  className="rounded-xl border border-stone-200 px-3 py-2 text-stone-500 hover:bg-red-50 hover:text-red-700 hover:border-red-200 self-end sm:self-auto"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Purposes list */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-stone-900">
              {t.settingsAdmin.purposesSection}
            </h2>
            <button
              type="button"
              onClick={() => setPurposes((prev) => [...prev, ''])}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-100"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.settingsAdmin.addPurpose}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {purposes.map((p, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  type="text"
                  aria-label={`${t.settingsAdmin.purposePlaceholder} ${idx + 1}`}
                  value={p}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPurposes((prev) =>
                      prev.map((item, i) => (i === idx ? val : item))
                    );
                  }}
                  placeholder={t.settingsAdmin.purposePlaceholder}
                  className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:border-brand"
                />
                <button
                  type="button"
                  onClick={() =>
                    setPurposes((prev) => prev.filter((_, i) => i !== idx))
                  }
                  aria-label={`${t.common.remove} ${p || idx + 1}`}
                  className="rounded-xl border border-stone-200 px-3 py-2 text-stone-500 hover:bg-red-50 hover:text-red-700 hover:border-red-200"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* SMTP */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-stone-900">
            {t.settingsAdmin.smtpSection}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="smtp-host"
                className="block text-sm font-medium text-stone-700 mb-1"
              >
                {t.settingsAdmin.smtpHost}
              </label>
              <input
                id="smtp-host"
                type="text"
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label
                htmlFor="smtp-port"
                className="block text-sm font-medium text-stone-700 mb-1"
              >
                {t.settingsAdmin.smtpPort}
              </label>
              <input
                id="smtp-port"
                type="number"
                value={smtpPort}
                onChange={(e) => setSmtpPort(Number(e.target.value) || 587)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm tabular-nums focus:outline-none focus:border-brand"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="smtp-user"
                className="block text-sm font-medium text-stone-700 mb-1"
              >
                {t.settingsAdmin.smtpUser}
              </label>
              <input
                id="smtp-user"
                type="text"
                value={smtpUser}
                onChange={(e) => setSmtpUser(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label
                htmlFor="smtp-password"
                className="block text-sm font-medium text-stone-700 mb-1"
              >
                {t.settingsAdmin.smtpPassword}
              </label>
              <input
                id="smtp-password"
                type="password"
                value={smtpPassword}
                onChange={(e) => setSmtpPassword(e.target.value)}
                placeholder={t.settingsAdmin.smtpPasswordPlaceholder}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="smtp-from"
              className="block text-sm font-medium text-stone-700 mb-1"
            >
              {t.settingsAdmin.smtpFrom}
            </label>
            <input
              id="smtp-from"
              type="text"
              value={smtpFrom}
              onChange={(e) => setSmtpFrom(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
            />
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={smtpSecure}
              onChange={(e) => setSmtpSecure(e.target.checked)}
              className="h-4 w-4 rounded border-stone-300 accent-teal-700"
            />
            <span className="text-sm font-medium text-stone-800">
              {t.settingsAdmin.smtpSecure}
            </span>
          </label>

          {/* Send test email */}
          <div className="pt-4 border-t border-stone-200 space-y-2.5">
            <label
              htmlFor="smtp-test-to"
              className="block text-sm font-medium text-stone-700"
            >
              {t.settingsAdmin.testEmailLabel}
            </label>
            {testError && <ErrorBanner message={testError} />}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="smtp-test-to"
                type="email"
                value={testEmailTo}
                onChange={(e) => setTestEmailTo(e.target.value)}
                placeholder={t.settingsAdmin.testEmailPlaceholder}
                className="flex-1 rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
              />
              <button
                type="button"
                disabled={sendingTest || !testEmailTo.trim()}
                onClick={() => void handleTestEmail()}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-800 hover:bg-stone-100 disabled:opacity-50 whitespace-nowrap"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{t.settingsAdmin.sendTestEmail}</span>
              </button>
            </div>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[46px] rounded-xl bg-brand hover:bg-brand-hover px-6 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60"
          >
            {saving ? t.common.saving : t.settingsAdmin.saveSettings}
          </button>
        </div>
      </form>
    </div>
  );
}
