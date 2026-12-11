import React from 'react';
import { useClientBranding } from '../../config/clientBrandingStore';

interface BrandAttributionFooterProps {
  compact?: boolean;
}

export const BrandAttributionFooter: React.FC<BrandAttributionFooterProps> = ({ compact = false }) => {
  const { resolved } = useClientBranding();

  return (
    <footer
      aria-label="Organization Attribution and Copyright"
      className={`shrink-0 bg-[#0b0f19] border-t border-[#F59E0B]/30 text-slate-300 ${
        compact ? 'px-4 py-2 text-xs' : 'px-5 py-3 text-xs'
      }`}
    >
      <div className="max-w-7xl mx-auto flex items-center gap-4">
        <img
          src={resolved.logoPath}
          alt={`${resolved.headerOrganization} Seal`}
          className={`${
            compact ? 'h-11 w-11' : 'h-14 w-14'
          } shrink-0 object-contain bg-transparent border-0`}
          onError={(e) => {
            (e.target as HTMLElement).style.display = 'none';
          }}
        />
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold text-[#FBBF24]">{resolved.headerOrganization}</span>
            {resolved.operatingAuthorityLine && (
              <>
                <span aria-hidden="true" className="text-slate-500">|</span>
                <span className="font-semibold text-slate-100">{resolved.operatingAuthorityLine}</span>
              </>
            )}
            <span aria-hidden="true" className="text-slate-500">|</span>
            <span>{resolved.website}</span>
            <span aria-hidden="true" className="text-slate-500">|</span>
            <span>{resolved.email}</span>
            <span aria-hidden="true" className="text-slate-500">|</span>
            <span>POC: <strong className="text-slate-100">{resolved.poc}</strong></span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-slate-300">{resolved.copyright}</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
