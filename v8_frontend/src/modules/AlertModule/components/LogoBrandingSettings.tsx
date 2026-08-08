// -------------------------------------------------------------
// Client Agency Logo Branding Settings Component
// -------------------------------------------------------------

import React from 'react';

interface LogoBrandingSettingsProps {
  clientLogo: string;
  onUpdateLogo: (logo: string) => void;
}

export const LogoBrandingSettings: React.FC<LogoBrandingSettingsProps> = ({
  clientLogo,
  onUpdateLogo,
}) => {
  return (
    <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl space-y-2 text-xs">
      <span className="font-mono font-bold text-slate-300 uppercase block">
        🏛️ Client / Agency Logo Branding Settings (Based on Login)
      </span>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onUpdateLogo('/assets/logo/cem_logo.png')}
          className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition flex items-center gap-2 ${
            clientLogo === '/assets/logo/cem_logo.png'
              ? 'bg-amber-950 border-amber-600 text-amber-300'
              : 'bg-slate-950 border-slate-800 text-slate-400'
          }`}
        >
          <img src="/assets/logo/cem_logo.png" alt="CEM Logo" className="w-4 h-4 object-contain" />
          CascadiaEM Official (Default)
        </button>
        <button
          type="button"
          onClick={() => onUpdateLogo('/assets/icons/incident-ic.png')}
          className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition flex items-center gap-2 ${
            clientLogo === '/assets/icons/incident-ic.png'
              ? 'bg-amber-950 border-amber-600 text-amber-300'
              : 'bg-slate-950 border-slate-800 text-slate-400'
          }`}
        >
          Seattle OEM Client Logo
        </button>
        <button
          type="button"
          onClick={() => onUpdateLogo('/assets/icons/fire-ic.png')}
          className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition flex items-center gap-2 ${
            clientLogo === '/assets/icons/fire-ic.png'
              ? 'bg-amber-950 border-amber-600 text-amber-300'
              : 'bg-slate-950 border-slate-800 text-slate-400'
          }`}
        >
          Tacoma Fire / EMS Client Logo
        </button>
      </div>
    </div>
  );
};
