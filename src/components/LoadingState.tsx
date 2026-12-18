import { useI18n } from '../i18n/I18nContext';

interface LoadingStateProps {
  rows?: number;
  label?: string;
}

export function LoadingState({ rows = 4, label }: LoadingStateProps) {
  const { t } = useI18n();

  return (
    <div
      role="status"
      aria-label={label ?? t.common.loading}
      className="space-y-3 py-2"
    >
      <div className="h-5 w-44 rounded bg-stone-200 animate-pulse" />
      <div className="space-y-2.5">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="h-11 w-full rounded-lg bg-stone-200/80 animate-pulse"
          />
        ))}
      </div>
      <span className="sr-only">{label ?? t.common.loading}</span>
    </div>
  );
}
