import React from 'react';
import {
  LIFELINE_COLORS,
  LIFELINE_LABELS,
  type LifelineId,
  type LifelineStatusKey,
} from './lifelineColors';

export interface LifelineBadgeProps {
  id: LifelineId;
  status?: LifelineStatusKey;
  size?: number;
  showLabel?: boolean;
  onClick?: () => void;
  active?: boolean;
}

function renderGlyph(id: LifelineId): React.ReactNode {
  switch (id) {
    case 'safety':
      return (
        <g fill="#003366">
          <path d="M50 18 C43 23 35 23 28 19 L23 25 C28 32 27 42 24 49 C21 57 27 68 50 75 C73 68 79 57 76 49 C73 42 72 32 77 25 L72 19 C65 23 57 23 50 18 Z" />
          <path
            d="M46 25 C48 33 38 38 36 49 C35 56 40 62 50 63 C60 62 65 55 62 46 C60 40 55 37 56 32 C53 34 52 38 53 41 C51 35 49 29 46 25 Z"
            fill="#FFFFFF"
          />
          <polygon points="50,38 36,44 64,44" fill="#003366" />
          <rect x="39" y="45" width="3" height="11" fill="#003366" />
          <rect x="45" y="45" width="3" height="11" fill="#003366" />
          <rect x="52" y="45" width="3" height="11" fill="#003366" />
          <rect x="58" y="45" width="3" height="11" fill="#003366" />
          <rect x="36" y="57" width="28" height="4" fill="#003366" />
        </g>
      );
    case 'food':
      return (
        <g fill="#003366">
          <polygon points="24,38 74,24 74,29 31,41 31,66 74,66 74,71 26,71 26,42 24,43" />
          <path d="M43 43 C43 43 36 53 36 58 C36 62 39 65 43 65 C47 65 50 62 50 58 C50 53 43 43 43 43 Z" />
          <path
            d="M40 58 C40 55 42 51 42 51 C42 51 38 55 39 59 C39.5 61 41 61 40 58 Z"
            fill="#FFFFFF"
          />
          <path d="M51 38 L58 47 L55 49 L48 40 Z" />
          <path d="M56 46 L68 62 C69 63.5 67 65.5 65.5 64 L53.5 48 Z" />
          <path d="M69 36 C65 39 59 47 57 51 L51 61 C49.5 63 52 65 53.5 63 L60 53 L62 54 L71 38 Z" />
        </g>
      );
    case 'health':
      return (
        <g fill="#003366">
          <circle cx="50" cy="24" r="4" />
          <rect x="48.5" y="28" width="3" height="44" rx="1.5" />
          <path d="M47 29 C39 25 31 28 24 32 C29 35 36 36 46 34 Z" />
          <path d="M53 29 C61 25 69 28 76 32 C71 35 64 36 54 34 Z" />
          <path
            d="M43 38 C35 41 35 47 45 50 C55 53 59 58 52 64 C48 67 45 68 44 70"
            fill="none"
            stroke="#003366"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M57 38 C65 41 65 47 55 50 C45 53 41 58 48 64 C52 67 55 68 56 70"
            fill="none"
            stroke="#003366"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </g>
      );
    case 'energy':
      return (
        <g fill="#003366">
          <circle cx="35" cy="48" r="15" />
          <polygon points="38,37 29,50 35,50 32,60 42,47 36,47" fill="#FFFFFF" />
          <rect x="51" y="31" width="21" height="36" rx="3" />
          <rect x="49" y="65" width="25" height="4" rx="1" />
          <rect x="54" y="35" width="15" height="10" rx="1" fill="#FFFFFF" />
          <path
            d="M61.5 49 C61.5 49 57 55 57 58.5 C57 61 59 63 61.5 63 C64 63 66 61 66 58.5 C66 55 61.5 49 61.5 49 Z"
            fill="#FFFFFF"
          />
          <path
            d="M72 36 L76 39 L76 56 C76 59 73 59 73 56 L73 48 L71 48"
            fill="none"
            stroke="#003366"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </g>
      );
    case 'comms':
      return (
        <g fill="#003366">
          <circle cx="50" cy="37" r="4" />
          <path d="M48 41 L40 69 L44 69 L46 61 L54 61 L56 69 L60 69 L52 41 Z" />
          <line x1="45" y1="53" x2="55" y2="49" stroke="#FFFFFF" strokeWidth="2" />
          <line x1="44" y1="59" x2="56" y2="59" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M41 30 A12 12 0 0 0 41 45" fill="none" stroke="#003366" strokeWidth="3" strokeLinecap="round" />
          <path d="M35 25 A19 19 0 0 0 35 50" fill="none" stroke="#003366" strokeWidth="3" strokeLinecap="round" />
          <path d="M29 20 A26 26 0 0 0 29 55" fill="none" stroke="#003366" strokeWidth="3" strokeLinecap="round" />
          <path d="M59 30 A12 12 0 0 1 59 45" fill="none" stroke="#003366" strokeWidth="3" strokeLinecap="round" />
          <path d="M65 25 A19 19 0 0 1 65 50" fill="none" stroke="#003366" strokeWidth="3" strokeLinecap="round" />
          <path d="M71 20 A26 26 0 0 1 71 55" fill="none" stroke="#003366" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case 'transport':
      return (
        <g fill="#003366">
          <path d="M38 30 L47 28 L42 22 L46 21 L54 26 L62 24 C65 23.5 66 26.5 63 28 L41 34 L35 30 Z" />
          <rect x="26" y="38" width="48" height="3" />
          <path d="M26 42 L74 42 L74 46 L68 46 L68 55 L63 55 L63 48 C63 45 55 45 50 45 C45 45 37 45 37 48 L37 55 L32 55 L32 46 L26 46 Z" />
          <polygon points="48,49 52,49 71,70 29,70" />
          <rect x="49" y="51" width="2" height="4" fill="#FFFFFF" />
          <rect x="49" y="57" width="2" height="5" fill="#FFFFFF" />
          <rect x="49" y="64" width="2" height="5" fill="#FFFFFF" />
        </g>
      );
    case 'hazmat':
      return (
        <g fill="#003366">
          <rect x="35" y="23" width="30" height="46" rx="2" />
          <rect x="33" y="22" width="34" height="3.5" rx="1.5" />
          <rect x="33" y="37" width="34" height="3" rx="1.5" />
          <rect x="33" y="52" width="34" height="3" rx="1.5" />
          <rect x="33" y="66.5" width="34" height="3.5" rx="1.5" />
          <polygon points="50,33 62,46 50,59 38,46" fill="#FFFFFF" />
          <rect x="48.5" y="38.5" width="3" height="10" rx="1.5" fill="#003366" />
          <circle cx="50" cy="52.5" r="1.8" fill="#003366" />
        </g>
      );
    case 'water':
      return (
        <g fill="#003366">
          <path d="M50 22 C50 22 30 47 30 60 C30 71 39 78 50 78 C61 78 70 71 70 60 C70 47 50 22 50 22 Z" />
          <path
            d="M41 59 C41 65 45 69 50 69"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </g>
      );
  }
}

export const LifelineBadge: React.FC<LifelineBadgeProps> = ({
  id,
  status = 'BLUE',
  size = 56,
  showLabel = true,
  onClick,
  active = false,
}) => {
  const colorObj = LIFELINE_COLORS[status] ?? LIFELINE_COLORS.BLUE;
  const label = LIFELINE_LABELS[id];

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label} — ${colorObj.label}`}
      title={`${label} — Status: ${colorObj.label} (click to cycle)`}
      className={`group flex flex-col items-center focus:outline-none focus:ring-2 focus:ring-[#E0A905] rounded-lg p-1 transition-transform ${
        onClick ? 'cursor-pointer hover:scale-105' : 'cursor-default'
      } ${active ? 'scale-105' : ''}`}
    >
      <div
        className={`relative rounded-full transition-shadow ${
          active ? 'ring-2 ring-[#E0A905] shadow-md' : 'shadow-sm group-hover:shadow-md'
        }`}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 100 100" className="w-full h-full" aria-hidden="true">
          <circle cx="50" cy="50" r="49" fill={colorObj.hex} />
          <circle cx="50" cy="50" r="39" fill="#003366" />
          <circle cx="50" cy="50" r="33" fill="#FFFFFF" />
          {renderGlyph(id)}
        </svg>
      </div>
      {showLabel && (
        <span className="mt-1 text-[11px] font-semibold leading-tight text-center max-w-[92px]">
          {label}
        </span>
      )}
      <span className="text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
        {colorObj.label}
      </span>
    </button>
  );
};
