import type { VisitType } from '../api/types';
import { useI18n } from '../i18n/I18nContext';

interface VisitTypeBadgeProps {
  type: VisitType;
}

const STYLES: Record<VisitType, string> = {
  self: 'bg-stone-100 text-stone-700 border-stone-200',
  returning: 'bg-teal-50 text-teal-800 border-teal-200',
  invited: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  operator: 'bg-sky-50 text-sky-800 border-sky-200',
};

export function VisitTypeBadge({ type }: VisitTypeBadgeProps) {
  const { t } = useI18n();
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${STYLES[type]}`}
    >
      {t.visitTypes[type]}
    </span>
  );
}
