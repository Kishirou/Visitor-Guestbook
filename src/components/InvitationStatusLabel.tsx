import { Ban, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import type { InvitationStatus } from '../api/types';
import { useI18n } from '../i18n/I18nContext';

interface InvitationStatusLabelProps {
  status: InvitationStatus;
}

export function InvitationStatusLabel({ status }: InvitationStatusLabelProps) {
  const { t } = useI18n();

  const config: Record<
    InvitationStatus,
    { icon: typeof Clock; cls: string }
  > = {
    waiting: {
      icon: Clock,
      cls: 'bg-[#FEF3C7] text-[#92400E]',
    },
    used: {
      icon: CheckCircle2,
      cls: 'bg-[#DCFCE7] text-[#166534]',
    },
    expired: {
      icon: AlertTriangle,
      cls: 'bg-[#F3F4F6] text-[#4B5563]',
    },
    cancelled: {
      icon: Ban,
      cls: 'bg-[#FEE2E2] text-[#991B1B]',
    },
  };

  const { icon: Icon, cls } = config[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${cls}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{t.invitationStatus[status]}</span>
    </span>
  );
}
