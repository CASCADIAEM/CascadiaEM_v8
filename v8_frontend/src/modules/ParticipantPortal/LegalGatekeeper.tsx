import React, { useState, useEffect } from 'react';
import { CanvaGlassPanel, CanvaButton } from '../../components/DesignSandbox';
import { playTacticalAlert } from './PortalDataBus';

interface LegalGatekeeperProps {
  onAccept: (
    tier: 'tier_1' | 'tier_2_vol' | 'tier_2_resp',
    name: string,
    phone: string,
    roleType: string,
    branch: 'Branch I (Alki Beach)' | 'Branch II (Reservation)' | 'Transit'
  ) => void;
}

export const LegalGatekeeper: React.FC<LegalGatekeeperProps> = ({ onAccept }) => {
  const [accepted, setAccepted] = useState(false);
  const [role, setRole] = useState<'participant' | 'volunteer' | 'responder'>('participant');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [roleType, setRoleType] = useState('medical'); // medical, security, rescue_boat, general
  const [branch, setBranch] = useState<'Branch I (Alki Beach)' | 'Branch II (Reservation)' | 'Transit'>('Branch I (Alki Beach)');
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlRole = params.get('role') || params.get('mobile');
    if (urlRole === 'responder' || urlRole === 'first-responder') {
      setRole('responder');
    } else if (urlRole === 'volunteer') {
      setRole('volunteer');
    } else {
      setRole('participant');
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accepted) {
      setError('You must accept the liability terms to proceed.');
      return;
    }
    if (!name.trim() || !phone.trim()) {
      setError('Please provide your name/callsign and active mobile phone number.');
      return;
    }

    // Play alert sound to confirm Web Audio permissions on interaction
    playTacticalAlert('single_beep');

    let tier: 'tier_1' | 'tier_2_vol' | 'tier_2_resp' = 'tier_1';
    if (role === 'volunteer') {
      tier = 'tier_2_vol';
    } else if (role === 'responder') {
      tier = 'tier_2_resp';
    }

    onAccept(tier, name.trim(), phone.trim(), role === 'responder' ? roleType : 'general', branch);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex items-center justify-center p-3 overflow-y-auto">
      <CanvaGlassPanel className="w-full max-w-lg border border-zinc-800 bg-zinc-950 shadow-2xl p-4 md:p-5 rounded-xl flex flex-col gap-3.5 my-auto text-zinc-100">
        {/* Branding header */}
        <div className="text-center">
          <h1 className="text-amber-500 font-extrabold tracking-widest text-lg md:text-xl uppercase">
            CASCADIAEM SAFETY PORTAL
          </h1>
          <p className="text-zinc-400 text-[10px] md:text-xs font-bold uppercase tracking-wider mt-0.5">
            AUXILIARY COORDINATION NETWORK
          </p>
        </div>

        {/* Scrollable Legal Box */}
        <div className="bg-black border border-zinc-850 p-3 rounded-lg text-xs text-zinc-300 max-h-36 overflow-y-auto leading-relaxed flex flex-col gap-2 font-mono">
          <p className="text-red-500 font-bold uppercase tracking-wide text-xs">
            ⚠️ CRITICAL WARNING: FAILURE-TO-ALERT LIABILITY DISCLAIMER
          </p>
          <p>
            1. This application is an <strong>AUXILIARY, INFORMATIONAL SAFETY AID</strong>. It does not replace established emergency services, radio networks, or direct 911 dispatch.
          </p>
          <p>
            2. <strong>TECHNICAL LIMITATIONS:</strong> Mobile browser tabs can sleep, lose cellular coverage, or fail to play audio alarms. Do not rely solely on this system for life safety.
          </p>
          <p>
            3. <strong>PRIMARY LIFELINES:</strong> If a safety boat rescue, medical emergency, or severe hazard occurs, immediately notify the Incident Commander via <strong>VHF Marine Radio Channel 16 / local frequencies</strong>, or dial <strong>911</strong>.
          </p>
          <p>
            4. <strong>LEGAL CONSENT:</strong> By checking agree, you acknowledge these conditions and waive any liability claims against the Incident Command staff or development team in the event of alert delivery failure.
          </p>
        </div>

        {/* Form controls */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label className="flex items-center gap-3 cursor-pointer bg-black/80 p-2.5 border border-zinc-850 rounded-lg select-none hover:border-zinc-700 transition-colors">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => {
                setAccepted(e.target.checked);
                setError('');
              }}
              className="h-5 w-5 min-w-[20px] min-h-[20px] accent-amber-500 cursor-pointer rounded border border-zinc-700"
            />
            <span className="text-zinc-200 text-xs font-bold leading-snug">
              I agree to the liability terms, failure-to-alert disclaimers, and operational mandates.
            </span>
          </label>

          {/* Conditional Tier Fields */}
          <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div>
                <label className="text-zinc-400 text-[10px] font-bold uppercase tracking-wider block mb-1">
                  {role === 'responder' ? 'Responder Name / Call Sign' : role === 'volunteer' ? 'Volunteer Name' : 'Participant Name / ID'}
                </label>
                <input
                  type="text"
                  placeholder={role === 'responder' ? 'Medical 1' : role === 'volunteer' ? 'Support Staff' : 'Participant 102'}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-xs font-bold p-2.5 bg-black border border-zinc-850 focus:border-amber-500 focus:outline-none rounded-lg text-white"
                />
              </div>
              <div>
                <label className="text-zinc-400 text-[10px] font-bold uppercase tracking-wider block mb-1">
                  On-Board Mobile Phone
                </label>
                <input
                  type="tel"
                  placeholder="206-555-0199"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full text-xs font-bold p-2.5 bg-black border border-zinc-850 focus:border-amber-500 focus:outline-none rounded-lg text-white"
                />
              </div>
            </div>

            {role === 'responder' && (
              <div>
                <label className="text-zinc-400 text-[10px] font-bold uppercase tracking-wider block mb-1">
                  Responder Specialty
                </label>
                <select
                  value={roleType}
                  onChange={(e) => setRoleType(e.target.value)}
                  className="bg-black border border-zinc-850 focus:border-amber-500 text-zinc-100 rounded-lg p-2.5 text-xs font-bold w-full focus:outline-none"
                >
                  <option value="medical">Medical Support</option>
                  <option value="security">Field Security</option>
                  <option value="rescue_boat">Water Rescue / Boat</option>
                </select>
              </div>
            )}

            <div>
              <label className="text-zinc-400 text-[10px] font-bold uppercase tracking-wider block mb-1">
                Active Operational Branch
              </label>
              <select
                value={branch}
                onChange={(e) => setBranch(e.target.value as any)}
                className="bg-black border border-zinc-850 focus:border-amber-500 text-zinc-100 rounded-lg p-2.5 text-xs font-bold w-full focus:outline-none"
              >
                <option value="Branch I (Alki Beach)">Branch I (Alki Beach Landing)</option>
                <option value="Branch II (Reservation)">Branch II (Muckleshoot Reservation)</option>
                <option value="Transit">In-Transit</option>
              </select>
            </div>
          </div>

          {error && <p className="text-red-500 text-[11px] font-bold text-center uppercase tracking-wide">{error}</p>}

          <CanvaButton type="submit" variant="primary" className="w-full py-2.5 mt-1 bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold uppercase tracking-widest rounded-lg transition-all active:scale-95 shadow-md">
            PROCEED TO OPERATIONAL SAFETY SYSTEM
          </CanvaButton>
        </form>
      </CanvaGlassPanel>
    </div>
  );
};
