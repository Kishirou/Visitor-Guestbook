import { AlertCircle, RotateCw } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface ErrorBannerProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorBanner({ message, onRetry }: ErrorBannerProps) {
  const { t } = useI18n();

  return (
    <div
      role="alert"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-900"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center min-h-[36px]"
        >
          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
          {t.common.retry}
        </button>
      )}
    </div>
  );
}
