import React, { useId, useState } from 'react';
import { CircleHelp, X } from 'lucide-react';

interface HelpTipProps {
  label: string;
  text: string;
  className?: string;
  floating?: boolean;
  iconSize?: number;
}

/**
 * Touch-, click-, and keyboard-safe borderless icon-only help disclosure.
 * Never depends on mouse hover; supports inline or floating toolbar placement.
 */
export const HelpTip: React.FC<HelpTipProps> = ({
  label,
  text,
  className = '',
  floating = false,
  iconSize = 26,
}) => {
  const [open, setOpen] = useState(false);
  const contentId = useId();

  return (
    <div
      className={`${
        floating ? 'relative inline-flex items-center' : 'inline-flex flex-col items-start gap-1.5'
      } ${className}`}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={contentId}
        aria-label={open ? `Hide help: ${label}` : `Show help: ${label}`}
        title={open ? `Hide help: ${label}` : `Help: ${label}`}
        className={`adaptive-control inline-flex items-center justify-center p-1.5 rounded-full border-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24] ${
          open
            ? 'bg-[#FBBF24]/15 text-[#FCD34D]'
            : 'bg-transparent text-[#FBBF24] hover:bg-[#FBBF24]/10 hover:text-[#FCD34D]'
        }`}
      >
        <CircleHelp size={iconSize} aria-hidden="true" />
      </button>

      {open && (
        <div
          id={contentId}
          role="note"
          className={`${
            floating
              ? 'absolute right-0 top-full mt-2 w-[min(90vw,22rem)] z-50'
              : 'w-full max-w-xl'
          } p-3 rounded-lg bg-[#0b0f19] border border-[#F59E0B]/60 text-xs sm:text-sm text-slate-100 leading-relaxed flex items-start justify-between gap-3 shadow-lg`}
        >
          <div className="space-y-0.5">
            <div className="text-xs font-extrabold text-[#FBBF24]">{label}</div>
            <span>{text}</span>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={`Close help: ${label}`}
            className="p-1 rounded border-0 bg-transparent hover:bg-[#162544] text-[#FBBF24] shrink-0 cursor-pointer"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
