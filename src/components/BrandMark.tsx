import { useEffect, useState } from 'react';
import { Building2 } from 'lucide-react';

interface BrandMarkProps {
  siteName: string;
  logoUrl?: string | null;
  /** Small grey text after the name, e.g. "· Buku Tamu". */
  suffix?: string;
  /** "light" for dark backgrounds. */
  tone?: 'dark' | 'light';
}

export function BrandMark({ siteName, logoUrl, suffix, tone = 'dark' }: BrandMarkProps) {
  const [imgError, setImgError] = useState(false);
  useEffect(() => setImgError(false), [logoUrl]);
  const light = tone === 'light';

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      {logoUrl && !imgError ? (
        <img
          src={logoUrl}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-8 w-8 rounded-[10px] object-contain bg-white border border-stone-200 shrink-0"
        />
      ) : (
        <div
          aria-hidden="true"
          className={`h-8 w-8 rounded-[10px] flex items-center justify-center shrink-0 ${
            light
              ? 'bg-gradient-to-br from-[#4ADE80] to-[#2DD4BF] text-[#052E16]'
              : 'bg-brand text-white shadow-[0_4px_10px_-3px_rgba(15,118,110,.55)]'
          }`}
        >
          <Building2 className="h-4 w-4" />
        </div>
      )}
      <span className={`text-[0.9375rem] font-semibold truncate ${light ? 'text-white' : 'text-stone-900'}`}>
        {siteName}
        {suffix && (
          <span className={`hidden md:inline font-normal ${light ? 'text-white/70' : 'text-stone-500'}`}> · {suffix}</span>
        )}
      </span>
    </div>
  );
}
