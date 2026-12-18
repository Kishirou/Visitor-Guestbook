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
      cls: 'bg-amber-50 text-amber-800 border-amber-200',
    },
    used: {
      icon: CheckCircle2,
      cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    },
    expired: {
      icon: AlertTriangle,
      cls: 'bg-stone-100 text-stone-600 border-stone-200',
    },
    cancelled: {
      icon: Ban,
      cls: 'bg-red-50 text-red-700 border-red-200',
    },
  };

  const { icon: Icon, cls } = config[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${cls}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{t.invitationStatus[status]}</span>
    </span>
  );
}
