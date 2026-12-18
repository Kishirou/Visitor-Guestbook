import { useState } from 'react';
import { Building2 } from 'lucide-react';

interface BrandMarkProps {
  siteName: string;
  logoUrl?: string | null;
}

export function BrandMark({ siteName, logoUrl }: BrandMarkProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      {logoUrl && !imgError ? (
        <img
          src={logoUrl}
          alt={siteName}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-8 w-8 rounded-lg object-contain bg-white border border-stone-200 shrink-0"
        />
      ) : (
        <div
          aria-hidden="true"
          className="h-8 w-8 rounded-lg bg-brand text-white flex items-center justify-center shrink-0"
        >
          <Building2 className="h-4 w-4" />
        </div>
      )}
      <span className="text-base font-bold tracking-tight text-stone-900 truncate">
        {siteName}
      </span>
    </div>
  );
}
