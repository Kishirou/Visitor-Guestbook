import React, { useCallback, useEffect, useState } from 'react';
import { Building2, ClipboardPaste, ImagePlus, ListChecks, Mail, Plus, Printer, Send, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  getPosterPdfUrl,
  getSettings,
  removeLogo,
  uploadLogo,
  sendTestEmail,
  updateSettings,
  type Host,
} from '../api';
import { BrandMark } from '../components/BrandMark';
import { ErrorBanner } from '../components/ErrorBanner';
import { initialsOf } from '../components/HostPurposeFields';
import { LoadingState } from '../components/LoadingState';
import { useStaff } from '../components/StaffLayout';
import { useToast } from '../components/ToastContext';
import { useI18n } from '../i18n/I18nContext';
import { formatWibTime } from '../utils/format';
import { setFavicon } from '../utils/favicon';

interface SectionDef {
  id: string;
  label: string;
  icon: typeof Building2;
  grad: string;
  bar: string;
}

function Row({ label, hint, children, htmlFor }: { label: string; hint?: React.ReactNode; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-[22px] py-4 border-t border-[#EEF2F0] first:border-t-0">
      <div className="flex-[1_1_260px] min-w-0">
        <label htmlFor={htmlFor} className="block text-sm font-semibold text-stone-900">{label}</label>
        {hint && <div className="mt-0.5 text-[0.8125rem] leading-snug text-stone-500">{hint}</div>}
      </div>
      <div className="flex-[0_1_340px] w-full sm:w-auto">{children}</div>
    </div>
  );
}

function Unit({ id, value, onChange, unit, min = 0 }: { id: string; value: number; onChange: (n: number) => void; unit: string; min?: number }) {
  return (
    <span className="inline-flex h-11 items-center overflow-hidden rounded-[10px] border border-stone-200 bg-white">
      <input
        id={id}
        type="number"
        min={min}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-full w-24 px-3 text-[0.9375rem] tabular-nums focus:outline-none"
      />
      <span className="h-full flex items-center px-3 border-l border-stone-200 bg-stone-50 text-sm text-stone-500">{unit}</span>
    </span>
  );
}

function Toggle({ id, on, onChange }: { id: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${on ? 'bg-brand' : 'bg-stone-300'}`}
    >
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );
}

function Section({ sec, hint, children }: { sec: SectionDef; hint: string; children: React.ReactNode }) {
    const Icon = sec.icon;
    return (
      <section id={sec.id} className="scroll-mt-24">
        <div className="mb-3 flex items-center gap-3">
          <span className={`h-9 w-9 shrink-0 rounded-[10px] bg-gradient-to-br ${sec.grad} text-white flex items-center justify-center`}>
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-bold">{sec.label}</h2>
            <div className="text-[0.8125rem] text-stone-500">{hint}</div>
          </div>
        </div>
        <div
          className="overflow-hidden rounded-2xl border border-[#E5EAE7] bg-white shadow-[0_14px_26px_-20px_rgba(15,23,42,.4)]"
          style={{ borderLeft: `4px solid ${sec.bar}` }}
        >
          {children}
        </div>
      </section>
    );
  };

export function AdminSettingsPage() {
  const { t } = useI18n();
  const { handleStaffError, refreshSite } = useStaff();
  const { showToast, openDownloadUrl } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const logoInput = React.useRef<HTMLInputElement>(null);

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
  const [testSentAt, setTestSentAt] = useState<string | null>(null);
  const [smtpPasswordSet, setSmtpPasswordSet] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState('set-general');
  const [newHostName, setNewHostName] = useState('');
  const [newHostDept, setNewHostDept] = useState('');
  const [newPurpose, setNewPurpose] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');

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
      setSmtpPasswordSet(s.smtp.passwordSet);
      setSavedSnapshot(
        JSON.stringify({
          siteName: s.siteName, retentionDays: s.retentionDays,
          duplicateWindowMinutes: s.duplicateWindowMinutes, operatorsCanInvite: s.operatorsCanInvite,
          hosts: s.hosts, purposes: s.purposes, smtpHost: s.smtp.host, smtpPort: s.smtp.port,
          smtpSecure: s.smtp.secure, smtpUser: s.smtp.user, smtpFrom: s.smtp.from, smtpPassword: '',
        })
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

  const handleLogoFile = async (file: File | undefined) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 1024 * 1024) {
      showToast(t.settingsAdmin.logoInvalid, 'error');
      return;
    }
    setLogoBusy(true);
    try {
      const saved = await uploadLogo(file);
      setLogoUrl(saved.logoUrl ?? '');
      setFavicon(saved.logoUrl);
      await refreshSite();
      showToast(t.settingsAdmin.logoUploaded, 'success');
    } catch (err) {
      showToast(handleStaffError(err), 'error');
    } finally {
      setLogoBusy(false);
      if (logoInput.current) logoInput.current.value = '';
    }
  };

  const handleLogoRemove = async () => {
    setLogoBusy(true);
    try {
      await removeLogo();
      setLogoUrl('');
      setFavicon(null);
      await refreshSite();
      showToast(t.settingsAdmin.logoRemoved, 'success');
    } catch (err) {
      showToast(handleStaffError(err), 'error');
    } finally {
      setLogoBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    try {
      const saved = await updateSettings({
        siteName,
        retentionDays,
        duplicateWindowMinutes,
        operatorsCanInvite,
        hosts: hosts.filter((h) => h.name.trim()),
        purposes: purposes.filter((p) => p.trim()),
        smtp: {
          host: smtpHost,
          port: smtpPort,
          secure: smtpSecure,
          user: smtpUser,
          from: smtpFrom,
          ...(smtpPassword ? { password: smtpPassword } : {}),
        },
      });
      setHosts(saved.hosts);
      setPurposes(saved.purposes);
      setSmtpPassword('');
      setSmtpPasswordSet(saved.smtp.passwordSet);
      setSavedSnapshot(
        JSON.stringify({
          siteName: saved.siteName, retentionDays: saved.retentionDays,
          duplicateWindowMinutes: saved.duplicateWindowMinutes, operatorsCanInvite: saved.operatorsCanInvite,
          hosts: saved.hosts, purposes: saved.purposes, smtpHost: saved.smtp.host, smtpPort: saved.smtp.port,
          smtpSecure: saved.smtp.secure, smtpUser: saved.smtp.user, smtpFrom: saved.smtp.from, smtpPassword: '',
        })
      );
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
    setTestSentAt(null);
    setSendingTest(true);
    try {
      await sendTestEmail(testEmailTo);
      setTestSentAt(formatWibTime(new Date().toISOString()));
      showToast(t.settingsAdmin.testEmailSent, 'success');
    } catch (err) {
      setTestError(handleStaffError(err));
    } finally {
      setSendingTest(false);
    }
  };

  const snapshot = JSON.stringify({
    siteName, retentionDays, duplicateWindowMinutes, operatorsCanInvite, hosts, purposes,
    smtpHost, smtpPort, smtpSecure, smtpUser, smtpFrom, smtpPassword,
  });
  const dirty = savedSnapshot !== null && snapshot !== savedSnapshot;

  const sections: SectionDef[] = [
    { id: 'set-general', label: t.settingsAdmin.navGeneral, icon: Building2, grad: 'from-[#16A34A] to-[#0F766E]', bar: '#16A34A' },
    { id: 'set-data', label: t.settingsAdmin.navData, icon: ShieldCheck, grad: 'from-[#F59E0B] to-[#EA580C]', bar: '#F59E0B' },
    { id: 'set-form', label: t.settingsAdmin.navForm, icon: ListChecks, grad: 'from-[#7C3AED] to-[#A855F7]', bar: '#7C3AED' },
    { id: 'set-email', label: t.settingsAdmin.navEmail, icon: Mail, grad: 'from-[#C026D3] to-[#DB2777]', bar: '#C026D3' },
  ];

  const header = (
    <div>
      <h1 className="text-[1.625rem] font-bold tracking-tight text-stone-900">{t.settingsAdmin.title}</h1>
      <p className="mt-1 text-[0.9375rem] text-stone-600">{t.settingsAdmin.subtitle}</p>
    </div>
  );

  if (loading) {
    return (
      <div className="space-y-6">
        {header}
        <div className="rounded-2xl border border-stone-200 bg-white p-6">
          <LoadingState rows={6} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        {header}
        <ErrorBanner message={error} onRetry={() => void load()} />
      </div>
    );
  }

  const input =
    'h-11 w-full rounded-[10px] border border-stone-200 bg-white px-3 text-[0.9375rem] text-stone-900 focus:outline-none focus:border-brand';





  const pasted = pasteText
    .split(/\r?\n/)
    .map((line) => line.split(/\t|,|;/).map((x) => x.trim()))
    .filter(([n]) => n)
    .map(([n, d]) => ({ name: n!, department: d ?? '' }));

  return (
    <form onSubmit={handleSave} className="space-y-[22px] pb-24">
      {header}
      {saveError && <ErrorBanner message={saveError} />}

      <div className="flex flex-wrap gap-7 items-start">
        <nav
          aria-label={t.settingsAdmin.title}
          className="flex-[1_1_100%] lg:flex-[0_0_14.5rem] lg:sticky lg:top-[84px] rounded-2xl border border-[#E5EAE7] bg-white p-2.5 flex flex-row lg:flex-col gap-0.5 overflow-x-auto shadow-[0_14px_26px_-20px_rgba(15,23,42,.4)]"
        >
          {sections.map((sec) => {
            const Icon = sec.icon;
            const on = activeSection === sec.id;
            return (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveSection(sec.id);
                  document.getElementById(sec.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className={`flex items-center gap-2.5 whitespace-nowrap rounded-[10px] px-3 py-2.5 text-sm ${
                  on ? 'bg-gradient-to-r from-[#DCFCE7] to-[#E0F2FE] font-bold text-[#14532D]' : 'font-medium text-stone-700 hover:bg-stone-50'
                }`}
              >
                <span className={`h-[26px] w-[26px] shrink-0 rounded-lg bg-gradient-to-br ${sec.grad} text-white flex items-center justify-center`}>
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                {sec.label}
              </a>
            );
          })}
        </nav>

        <div className="flex-[1_1_560px] min-w-0 max-w-[55rem] space-y-7">
          <Section sec={sections[0]} hint={t.settingsAdmin.generalHint}>
            <Row label={t.settingsAdmin.siteNameLabel} hint={t.settingsAdmin.siteNameHint} htmlFor="set-site-name">
              <input id="set-site-name" type="text" required value={siteName} onChange={(e) => setSiteName(e.target.value)} className={input} />
            </Row>
            <Row label={t.settingsAdmin.logoUrlLabel} hint={t.settingsAdmin.logoHint}>
              <div className="flex flex-wrap items-center gap-3">
                <BrandMark siteName="" logoUrl={logoUrl || null} />
                <input
                  ref={logoInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  aria-label={t.settingsAdmin.logoUpload}
                  onChange={(e) => void handleLogoFile(e.target.files?.[0])}
                />
                <button
                  type="button"
                  disabled={logoBusy}
                  onClick={() => logoInput.current?.click()}
                  className="inline-flex items-center gap-2 h-11 px-4 rounded-[10px] border border-stone-300 bg-white text-sm font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-60"
                >
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                  {logoUrl ? t.settingsAdmin.logoChange : t.settingsAdmin.logoUpload}
                </button>
                {logoUrl && (
                  <button
                    type="button"
                    disabled={logoBusy}
                    onClick={() => void handleLogoRemove()}
                    className="inline-flex items-center gap-2 h-11 px-3 rounded-[10px] text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    {t.settingsAdmin.logoRemove}
                  </button>
                )}
              </div>
            </Row>
            <Row label={t.settingsAdmin.posterLabel} hint={t.settingsAdmin.posterHint}>
              <button
                type="button"
                onClick={() => openDownloadUrl(getPosterPdfUrl())}
                className="inline-flex items-center gap-2 h-11 px-4 rounded-[10px] border border-stone-300 bg-white text-sm font-semibold text-stone-700 hover:bg-stone-100"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                {t.settingsAdmin.printPoster}
              </button>
            </Row>
          </Section>

          <Section sec={sections[1]} hint={t.settingsAdmin.dataHint}>
            <Row label={t.settingsAdmin.retentionLabel} hint={t.settingsAdmin.retentionHint2} htmlFor="set-retention">
              <Unit id="set-retention" value={retentionDays} onChange={setRetentionDays} unit={t.settingsAdmin.daysUnit} />
            </Row>
            <Row label={t.settingsAdmin.duplicateLabel} hint={t.settingsAdmin.duplicateHint} htmlFor="set-dup">
              <Unit id="set-dup" value={duplicateWindowMinutes} onChange={setDuplicateWindowMinutes} unit={t.settingsAdmin.minutesUnit} min={1} />
            </Row>
            <Row label={t.settingsAdmin.inviteLabel} hint={t.settingsAdmin.inviteHint} htmlFor="set-invite">
              <Toggle id="set-invite" on={operatorsCanInvite} onChange={setOperatorsCanInvite} />
            </Row>
          </Section>

          <Section sec={sections[2]} hint={t.settingsAdmin.formHint}>
            <Row
              label={t.settingsAdmin.hostsLabel}
              hint={t.settingsAdmin.hostsHint}
            >
              <div className="flex items-center justify-end gap-3 text-sm text-stone-500">
                {t.settingsAdmin.peopleCount.replace('{n}', String(hosts.length))}
                <button
                  type="button"
                  onClick={() => setPasteOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-stone-300 bg-white text-[0.8125rem] font-semibold text-stone-700 hover:bg-stone-100"
                >
                  <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
                  {t.settingsAdmin.pasteList}
                </button>
              </div>
            </Row>
            <div className="px-[22px] pb-4 space-y-3">
              {pasteOpen && (
                <div className="rounded-xl border border-dashed border-[#C4B5FD] bg-[#FAF5FF] p-3 space-y-2">
                  <p className="text-[0.8125rem] text-stone-600">{t.settingsAdmin.pasteHint}</p>
                  <textarea
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    rows={4}
                    aria-label={t.settingsAdmin.pasteList}
                    placeholder={'Andi Pratama, IT\nSiti Rahma, HRD'}
                    className="w-full rounded-[10px] border border-stone-200 bg-white p-3 text-sm focus:outline-none focus:border-brand"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={pasted.length === 0}
                      onClick={() => {
                        setHosts((prev) => {
                          const seen = new Set(prev.map((h) => h.name.toLowerCase()));
                          return [...prev, ...pasted.filter((h) => !seen.has(h.name.toLowerCase()))];
                        });
                        setPasteText('');
                        setPasteOpen(false);
                      }}
                      className="h-9 px-3.5 rounded-lg bg-brand hover:bg-brand-hover text-[0.8125rem] font-semibold text-white disabled:opacity-50"
                    >
                      {t.settingsAdmin.pasteAdd.replace('{n}', String(pasted.length))}
                    </button>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[340px] overflow-y-auto">
                {hosts.map((h, idx) => (
                  <div key={idx} className="flex items-center gap-2.5 rounded-xl border border-[#EEF2F0] bg-stone-50/60 px-2.5 py-2">
                    <span className="h-8 w-8 shrink-0 rounded-full bg-gradient-to-br from-[#BBF7D0] to-[#99F6E4] text-[#065F46] flex items-center justify-center text-[0.6875rem] font-bold">
                      {initialsOf(h.name || '?')}
                    </span>
                    <input
                      aria-label={t.settingsAdmin.hostNamePlaceholder}
                      value={h.name}
                      onChange={(e) => setHosts((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))}
                      className="flex-1 min-w-0 bg-transparent text-sm font-semibold focus:outline-none"
                    />
                    <input
                      aria-label={t.settingsAdmin.hostDeptPlaceholder}
                      value={h.department}
                      onChange={(e) => setHosts((prev) => prev.map((x, i) => (i === idx ? { ...x, department: e.target.value } : x)))}
                      className="w-24 bg-transparent text-[0.8125rem] text-stone-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setHosts((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`${t.settingsAdmin.remove} ${h.name}`}
                      className="h-7 w-7 shrink-0 flex items-center justify-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  value={newHostName}
                  onChange={(e) => setNewHostName(e.target.value)}
                  placeholder={t.settingsAdmin.hostNameShort}
                  aria-label={t.settingsAdmin.hostNameShort}
                  className={`${input} flex-[2_1_180px] !w-auto`}
                />
                <input
                  value={newHostDept}
                  onChange={(e) => setNewHostDept(e.target.value)}
                  placeholder={t.settingsAdmin.hostDeptPlaceholder}
                  aria-label={t.settingsAdmin.hostDeptPlaceholder}
                  className={`${input} flex-[1_1_120px] !w-auto`}
                />
                <button
                  type="button"
                  disabled={!newHostName.trim()}
                  onClick={() => {
                    setHosts((prev) => [...prev, { name: newHostName.trim(), department: newHostDept.trim() }]);
                    setNewHostName('');
                    setNewHostDept('');
                  }}
                  className="inline-flex items-center gap-1.5 h-11 px-4 rounded-[10px] border border-stone-300 bg-white text-sm font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" /> {t.settingsAdmin.add}
                </button>
              </div>
            </div>

            <Row label={t.settingsAdmin.purposesLabel} hint={t.settingsAdmin.purposesHint}>
              <div className="text-right text-sm text-stone-500">
                {t.settingsAdmin.choicesCount.replace('{n}', String(purposes.length))}
              </div>
            </Row>
            <div className="px-[22px] pb-5 space-y-3">
              <div className="flex flex-wrap gap-2">
                {purposes.map((p, idx) => (
                  <span key={`${p}-${idx}`} className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD6FE] bg-[#F5F3FF] pl-3.5 pr-1.5 py-1 text-sm font-medium text-[#5B21B6]">
                    {p}
                    <button
                      type="button"
                      onClick={() => setPurposes((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`${t.settingsAdmin.remove} ${p}`}
                      className="h-6 w-6 flex items-center justify-center rounded-full hover:bg-[#EDE9FE]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={newPurpose}
                  onChange={(e) => setNewPurpose(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (newPurpose.trim()) {
                        setPurposes((prev) => [...prev, newPurpose.trim()]);
                        setNewPurpose('');
                      }
                    }
                  }}
                  placeholder={t.settingsAdmin.newPurpose}
                  aria-label={t.settingsAdmin.newPurpose}
                  className={`${input} max-w-[280px]`}
                />
                <button
                  type="button"
                  disabled={!newPurpose.trim()}
                  onClick={() => {
                    setPurposes((prev) => [...prev, newPurpose.trim()]);
                    setNewPurpose('');
                  }}
                  className="inline-flex items-center gap-1.5 h-11 px-4 rounded-[10px] border border-stone-300 bg-white text-sm font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" /> {t.settingsAdmin.add}
                </button>
              </div>
            </div>
          </Section>

          <Section sec={sections[3]} hint={t.settingsAdmin.emailHint}>
            <Row label={t.settingsAdmin.serverPort} hint={t.settingsAdmin.serverHint} htmlFor="set-smtp-host">
              <div className="flex gap-2">
                <input id="set-smtp-host" value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)} placeholder="mail.perusahaan.co.id" className={input} />
                <input
                  aria-label={t.settingsAdmin.smtpPort}
                  type="number"
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(Number(e.target.value))}
                  className={`${input} !w-24 tabular-nums`}
                />
              </div>
            </Row>
            <Row label={t.settingsAdmin.smtpSecure} hint={t.settingsAdmin.secureHint} htmlFor="set-smtp-secure">
              <Toggle id="set-smtp-secure" on={smtpSecure} onChange={setSmtpSecure} />
            </Row>
            <Row label={t.settingsAdmin.smtpUser} hint={t.settingsAdmin.userHint} htmlFor="set-smtp-user">
              <input id="set-smtp-user" value={smtpUser} onChange={(e) => setSmtpUser(e.target.value)} autoComplete="off" className={input} />
            </Row>
            <Row
              label={t.settingsAdmin.smtpPassword}
              hint={t.settingsAdmin.passwordHint}
              htmlFor="set-smtp-pass"
            >
              <span className="relative block">
                <input
                  id="set-smtp-pass"
                  type="password"
                  value={smtpPassword}
                  onChange={(e) => setSmtpPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder={smtpPasswordSet ? '••••••••' : ''}
                  className={`${input} pr-24`}
                />
                {smtpPasswordSet && !smtpPassword && (
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-xs font-semibold text-[#166534]">
                    {t.settingsAdmin.passwordSaved}
                  </span>
                )}
              </span>
            </Row>
            <Row label={t.settingsAdmin.smtpFrom} hint={t.settingsAdmin.fromHint} htmlFor="set-smtp-from">
              <input id="set-smtp-from" value={smtpFrom} onChange={(e) => setSmtpFrom(e.target.value)} placeholder="Buku Tamu <bukutamu@perusahaan.co.id>" className={input} />
            </Row>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-[22px] py-4 border-t border-[#EEF2F0] bg-gradient-to-r from-[#FDF4FF] to-white">
              <div className="flex-[1_1_220px]">
                <div className="text-sm font-semibold">{t.settingsAdmin.sendTestEmail}</div>
                {testError ? (
                  <div className="mt-0.5 text-[0.8125rem] text-red-600">{testError}</div>
                ) : testSentAt ? (
                  <div className="mt-0.5 text-[0.8125rem] text-[#166534]">✓ {t.settingsAdmin.testEmailSent} {testSentAt}</div>
                ) : (
                  <div className="mt-0.5 text-[0.8125rem] text-stone-500">{dirty ? t.settingsAdmin.unsaved : ''}</div>
                )}
              </div>
              <div className="flex flex-[0_1_340px] gap-2">
                <input
                  type="email"
                  value={testEmailTo}
                  onChange={(e) => setTestEmailTo(e.target.value)}
                  placeholder={t.settingsAdmin.testEmailPlaceholder}
                  aria-label={t.settingsAdmin.testEmailLabel}
                  className={input}
                />
                <button
                  type="button"
                  disabled={sendingTest || !testEmailTo.trim()}
                  onClick={() => void handleTestEmail()}
                  className="inline-flex items-center gap-1.5 h-11 px-4 rounded-[10px] border border-stone-300 bg-white text-sm font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {t.common.send}
                </button>
              </div>
            </div>
          </Section>
        </div>
      </div>

      {/* Sticky save bar */}
      <div className="fixed bottom-0 left-0 right-0 lg:left-60 z-20 border-t border-stone-200 bg-white/95 backdrop-blur px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3 shadow-[0_-10px_24px_-18px_rgba(15,23,42,.45)]">
        <span className={`text-sm font-semibold ${dirty ? 'text-[#B45309]' : 'text-stone-500'}`}>
          {dirty ? `● ${t.settingsAdmin.unsaved}` : `✓ ${t.settingsAdmin.noChanges}`}
        </span>
        <span className="flex gap-2.5">
          <button
            type="button"
            disabled={!dirty || saving}
            onClick={() => void load()}
            className="h-11 px-4 rounded-[10px] border border-stone-300 bg-white text-sm font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
          >
            {t.settingsAdmin.discard}
          </button>
          <button
            type="submit"
            disabled={!dirty || saving}
            className="h-11 px-5 rounded-[10px] bg-brand hover:bg-brand-hover text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? t.common.saving : t.settingsAdmin.saveChanges}
          </button>
        </span>
      </div>
    </form>
  );
}
