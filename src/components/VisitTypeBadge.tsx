import type { VisitType } from '../api/types';
import { useI18n } from '../i18n/I18nContext';

interface VisitTypeBadgeProps {
  type: VisitType;
}

const STYLES: Record<VisitType, string> = {
  self: 'bg-[#DCFCE7] text-[#166534]',
  returning: 'bg-[#E0F2FE] text-[#075985]',
  invited: 'bg-[#EDE9FE] text-[#5B21B6]',
  operator: 'bg-[#FAE8FF] text-[#86198F]',
};

export function VisitTypeBadge({ type }: VisitTypeBadgeProps) {
  const { t } = useI18n();
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${STYLES[type]}`}
    >
      {t.visitTypes[type]}
    </span>
  );
}
