import { useI18n } from '../i18n/I18nContext';

export function LanguageToggle({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const { lang, setLang } = useI18n();
  const light = tone === 'light';
  const btn = (code: 'id' | 'en') => (
    <button
      type="button"
      onClick={() => setLang(code)}
      aria-pressed={lang === code}
      className={`px-2.5 h-[30px] font-semibold transition-colors ${
        lang === code
          ? light
            ? 'bg-white text-[#064E3B]'
            : 'bg-[#15803D] text-white'
          : light
            ? 'text-white/80 hover:text-white'
            : 'bg-white text-stone-500 hover:text-stone-900'
      }`}
    >
      {code.toUpperCase()}
    </button>
  );
  return (
    <div
      role="group"
      aria-label="Language"
      className={`inline-flex overflow-hidden rounded-lg border text-xs shrink-0 ${
        light ? 'border-white/35' : 'border-stone-200'
      }`}
    >
      {btn('id')}
      {btn('en')}
    </div>
  );
}
