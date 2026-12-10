import React, { useId, useState } from 'react';
import { Info, X } from 'lucide-react';

interface HelpTipProps {
  label: string;
  text: string;
  className?: string;
}

/**
 * Touch-, click-, and keyboard-safe inline help disclosure.
 * Never depends on mouse hover and renders inline so it never clips off-screen on tablets/phones.
 */
export const HelpTip: React.FC<HelpTipProps> = ({ label, text, className = '' }) => {
  const [open, setOpen] = useState(false);
  const contentId = useId();

  return (
    <div className={`inline-flex flex-col items-start gap-1.5 ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={contentId}
        aria-label={open ? `Hide help: ${label}` : `Show help: ${label}`}
        className="adaptive-control inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#355080] bg-[#131B2F] hover:border-[#FBBF24] text-xs font-bold text-[#FBBF24] cursor-pointer transition-colors"
      >
        <Info size={15} aria-hidden="true" />
        <span>{open ? 'Hide Help' : label}</span>
      </button>

      {open && (
        <div
          id={contentId}
          role="note"
          className="w-full max-w-xl p-3 rounded-lg bg-[#0b0f19] border border-[#F59E0B]/60 text-xs sm:text-sm text-slate-100 leading-relaxed flex items-start justify-between gap-3 shadow-lg"
        >
          <span>{text}</span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={`Close help: ${label}`}
            className="p-1 rounded hover:bg-[#162544] text-[#FBBF24] shrink-0 cursor-pointer"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
