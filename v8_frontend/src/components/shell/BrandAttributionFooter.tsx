import React from 'react';
import { CEM_BRANDING } from '../../config/branding';

interface BrandAttributionFooterProps {
  compact?: boolean;
}

export const BrandAttributionFooter: React.FC<BrandAttributionFooterProps> = ({ compact = false }) => {
  return (
    <footer
      aria-label="Organization Attribution and Copyright"
      className={`bg-[#0b0f19] border-t border-[#F59E0B]/30 text-slate-300 ${
        compact ? 'px-4 py-2 text-xs' : 'px-5 py-3 text-xs'
      }`}
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-bold text-[#FBBF24]">{CEM_BRANDING.organization}</span>
          <span aria-hidden="true" className="text-slate-500">|</span>
          <span>{CEM_BRANDING.website}</span>
          <span aria-hidden="true" className="text-slate-500">|</span>
          <span>{CEM_BRANDING.email}</span>
          <span aria-hidden="true" className="text-slate-500">|</span>
          <span>Principal Authority: <strong className="text-slate-100">{CEM_BRANDING.principalAuthority}</strong></span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>{CEM_BRANDING.framework}</span>
          <span aria-hidden="true" className="text-slate-500">|</span>
          <span className="text-slate-200 font-semibold">{CEM_BRANDING.copyright}</span>
        </div>
      </div>
    </footer>
  );
};
