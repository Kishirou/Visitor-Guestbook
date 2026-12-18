import { useI18n } from '../i18n/I18nContext';

export function LanguageToggle() {
  const { lang, setLang } = useI18n();

  return (
    <div
      role="group"
      aria-label="Language"
      className="inline-flex items-center rounded-lg border border-stone-300 bg-white p-0.5 text-xs font-semibold shrink-0"
    >
      <button
        type="button"
        onClick={() => setLang('id')}
        aria-pressed={lang === 'id'}
        className={`px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[32px] ${
          lang === 'id'
            ? 'bg-brand text-white'
            : 'text-stone-600 hover:text-stone-900'
        }`}
      >
        ID
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={`px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[32px] ${
          lang === 'en'
            ? 'bg-brand text-white'
            : 'text-stone-600 hover:text-stone-900'
        }`}
      >
        EN
      </button>
    </div>
  );
}
