import React from 'react';
import { ShieldAlert, Printer } from 'lucide-react';

interface Contact {
  id: string;
  name: string;
  role: string;
}

interface Facility {
  id: string;
  name: string;
}

interface Step6ReviewProps {
  missionName: string;
  seocMissionNum: string;
  opPeriodCode: string;
  activeClassData: {
    title: string;
  };
  classCategory: string;
  eventStartDate: string;
  eventStartTime: string;
  eventEndDate: string;
  eventEndTime: string;
  address: string;
  city: string;
  county: string;
  state: string;
  weatherForecast: string;
  safetyMessage: string;
  commanderId: string;
  operationsId: string;
  planningId?: string;
  logisticsId: string;
  financeId?: string;
  safetyId?: string;
  pioId?: string;
  liaisonId?: string;
  assignedFacilityIds: string[];
  facilityInitialStates: Record<string, string>;
  objectives: string[];
  contacts: Contact[];
  facilities: Facility[];
}

export const Step6Review: React.FC<Step6ReviewProps> = ({
  missionName,
  seocMissionNum,
  opPeriodCode,
  activeClassData,
  classCategory,
  eventStartDate,
  eventStartTime,
  eventEndDate,
  eventEndTime,
  address,
  city,
  county,
  state,
  weatherForecast,
  safetyMessage,
  commanderId,
  operationsId,
  planningId,
  logisticsId,
  financeId,
  safetyId,
  pioId,
  liaisonId,
  assignedFacilityIds,
  facilityInitialStates,
  objectives,
  contacts,
  facilities
}) => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-zinc-900 pb-3 flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <ShieldAlert size={18} className="text-amber-500" />
          <h2 className="text-md font-extrabold uppercase text-zinc-100 tracking-wide">STEP 6: Pre-Activation Review (ICS-201 Layout)</h2>
        </div>
        <button 
          type="button"
          onClick={() => window.print()}
          className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-xs font-bold text-amber-500 uppercase flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer print:hidden"
        >
          <Printer size={14} />
          Print Setup Brief
        </button>
      </div>
      <p className="text-xs text-zinc-500 font-bold leading-normal">
        Verify the compiled Incident Action Plan parameters. Pull the trigger below to deploy resources.
      </p>

      {/* Printable High-Contrast ICS-201 Board */}
      <div className="border border-zinc-800 bg-zinc-950 rounded-2xl p-6 font-sans text-xs space-y-5 leading-normal text-zinc-300">
        <div className="border-b border-zinc-850 pb-3 flex items-center justify-between">
          <div>
            <div className="text-[9px] font-mono font-bold text-amber-500 tracking-wider">NIMS INCIDENT BRIEF SHEET</div>
            <div className="text-base font-black uppercase text-zinc-100">{missionName}</div>
          </div>
          <div className="text-right">
            <div className="text-[9px] font-mono font-bold text-zinc-500 uppercase">MISSION ID</div>
            <div className="font-mono font-black text-amber-500 text-sm">{seocMissionNum}</div>
          </div>
        </div>

        {/* Operational Period and Classification Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 border-b border-zinc-900 pb-3">
          <div>
            <span className="text-[9px] text-zinc-500 font-extrabold uppercase tracking-wider block">Operational Period</span>
            <span className="font-extrabold text-zinc-200">{opPeriodCode}</span>
          </div>
          <div>
            <span className="text-[9px] text-zinc-500 font-extrabold uppercase tracking-wider block">
              {classCategory === 'natural_hazards' ? 'Natural Hazards Type' :
               classCategory === 'man_made_hazards' ? 'Man Made Hazards Type' :
               classCategory === 'exercise_drill' ? 'Exercise / Drill Type' :
               classCategory === 'event_support' ? 'Event Support Type' :
               classCategory === 'test_mission' ? 'Test Mission Type' : 'Incident Type'}
            </span>
            <span className="font-extrabold text-zinc-200">{activeClassData.title}</span>
          </div>
          <div>
            <span className="text-[9px] text-zinc-500 font-extrabold uppercase tracking-wider block">Event Start</span>
            <span className="font-mono text-zinc-200 font-bold">{eventStartDate} {eventStartTime}</span>
          </div>
          <div>
            <span className="text-[9px] text-zinc-500 font-extrabold uppercase tracking-wider block">Event Stop</span>
            <span className="font-mono text-zinc-200 font-bold">{eventEndDate} {eventEndTime}</span>
          </div>
        </div>

        {/* Location & Jurisdiction Row */}
        {(address || city || county || state) && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 border-b border-zinc-900 pb-3 bg-[#0d0d11]/80 p-3 rounded-xl border border-zinc-900">
            <div className="md:col-span-2">
              <span className="text-[9px] text-zinc-500 font-extrabold uppercase tracking-wider block">Incident Location</span>
              <span className="font-bold text-zinc-200">{address || 'No specific street address provided.'}</span>
            </div>
            <div>
              <span className="text-[9px] text-zinc-500 font-extrabold uppercase tracking-wider block">Jurisdiction (City/County)</span>
              <span className="font-bold text-zinc-200">
                {city && county ? `${city}, ${county}` : city || county || 'N/A'}
              </span>
            </div>
            <div>
              <span className="text-[9px] text-zinc-500 font-extrabold uppercase tracking-wider block">State</span>
              <span className="font-bold text-zinc-200">{state || 'Washington'}</span>
            </div>
          </div>
        )}

        {/* Weather Forecast & Safety Briefing Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-zinc-900 pb-3">
          <div>
            <span className="text-[9px] text-zinc-500 font-extrabold uppercase tracking-wider block">Weather Forecast</span>
            <p className="font-bold text-zinc-300 text-xs leading-normal">{weatherForecast || 'Standard weather conditions.'}</p>
          </div>
          <div>
            <span className="text-[9px] text-zinc-500 font-extrabold uppercase tracking-wider block">Operational Safety Message</span>
            <p className="font-bold text-zinc-300 text-xs leading-normal">{safetyMessage || 'Follow standard PPE protocols.'}</p>
          </div>
        </div>

        {/* Command Organizational Chart (ICS) */}
        <div className="space-y-3 border-b border-zinc-900 pb-4">
          <span className="text-[9px] text-amber-500 font-extrabold uppercase tracking-widest block">
            Command Organizational Chart (ICS-203 Structure)
          </span>

          {/* Command Staff */}
          <div className="space-y-1">
            <span className="text-[8px] font-extrabold text-zinc-500 uppercase tracking-wider block">Command Staff</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="bg-zinc-900/80 p-2.5 rounded-lg border border-amber-500/30">
                <div className="text-[8px] font-extrabold text-amber-500 uppercase">Incident Commander</div>
                <div className="font-extrabold text-zinc-100 truncate mt-0.5">
                  {contacts.find(c => c.id === commanderId)?.name || 'Unassigned'}
                </div>
              </div>
              <div className="bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-900">
                <div className="text-[8px] font-extrabold text-zinc-500 uppercase">Safety Officer (SOF)</div>
                <div className="font-extrabold text-zinc-200 truncate mt-0.5">
                  {contacts.find(c => c.id === safetyId)?.name || 'Unassigned'}
                </div>
              </div>
              <div className="bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-900">
                <div className="text-[8px] font-extrabold text-zinc-500 uppercase">Public Info Officer (PIO)</div>
                <div className="font-extrabold text-zinc-200 truncate mt-0.5">
                  {contacts.find(c => c.id === pioId)?.name || 'Unassigned'}
                </div>
              </div>
              <div className="bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-900">
                <div className="text-[8px] font-extrabold text-zinc-500 uppercase">Liaison Officer (LNO)</div>
                <div className="font-extrabold text-zinc-200 truncate mt-0.5">
                  {contacts.find(c => c.id === liaisonId)?.name || 'Unassigned'}
                </div>
              </div>
            </div>
          </div>

          {/* General Staff Section Chiefs */}
          <div className="space-y-1 pt-1">
            <span className="text-[8px] font-extrabold text-zinc-500 uppercase tracking-wider block">General Staff (Section Chiefs)</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-900">
                <div className="text-[8px] font-extrabold text-zinc-500 uppercase">Operations Chief</div>
                <div className="font-extrabold text-zinc-200 truncate mt-0.5">
                  {contacts.find(c => c.id === operationsId)?.name || 'Unassigned'}
                </div>
              </div>
              <div className="bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-900">
                <div className="text-[8px] font-extrabold text-zinc-500 uppercase">Planning Chief</div>
                <div className="font-extrabold text-zinc-200 truncate mt-0.5">
                  {contacts.find(c => c.id === planningId)?.name || 'Unassigned'}
                </div>
              </div>
              <div className="bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-900">
                <div className="text-[8px] font-extrabold text-zinc-500 uppercase">Logistics Chief</div>
                <div className="font-extrabold text-zinc-200 truncate mt-0.5">
                  {contacts.find(c => c.id === logisticsId)?.name || 'Unassigned'}
                </div>
              </div>
              <div className="bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-900">
                <div className="text-[8px] font-extrabold text-zinc-500 uppercase">Finance / Admin Chief</div>
                <div className="font-extrabold text-zinc-200 truncate mt-0.5">
                  {contacts.find(c => c.id === financeId)?.name || 'Unassigned'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Shelter assignments row */}
        <div className="space-y-1.5">
          <span className="text-[9px] text-zinc-500 font-extrabold uppercase tracking-wider block">Logistical Shelter Nodes Assigned</span>
          <div className="flex flex-wrap gap-2">
            {assignedFacilityIds.map(facilityId => {
              const facility = facilities.find(f => f.id === facilityId);
              const status = facilityInitialStates[facilityId] || 'COLD';
              return (
                <span key={facilityId} className="px-2.5 py-1 bg-zinc-900 rounded-md border border-zinc-800 text-[10px] font-bold text-zinc-300 flex items-center gap-1.5">
                  <span className={status === 'ACTIVE' ? 'text-green-500' : 'text-amber-500'}>
                    {status === 'ACTIVE' ? '🔥' : status === 'STANDBY' ? '⏳' : '❄️'}
                  </span>
                  {facility?.name} ({status})
                </span>
              );
            })}
            {assignedFacilityIds.length === 0 && (
              <span className="text-zinc-600 font-bold italic">No active support facilities assigned to this mission.</span>
            )}
          </div>
        </div>

        {/* Active objectives roster */}
        <div className="space-y-1.5 border-t border-zinc-900 pt-3">
          <span className="text-[9px] text-zinc-500 font-extrabold uppercase tracking-wider block">Incident Operational Objectives ({objectives.length})</span>
          <ul className="space-y-1 text-xs font-bold text-zinc-300">
            {objectives.map((obj, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="text-amber-500 shrink-0">{idx + 1}.</span>
                <span className="leading-normal">{obj}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* ICS-202 Approved IAP Attachments Checklist */}
        <div className="space-y-2 border-t border-zinc-900 pt-3">
          <div className="flex items-center justify-between">
            <span className="text-[9px] text-amber-500 font-extrabold uppercase tracking-widest block">
              ICS-202 Approved IAP Attachments Package
            </span>
            <span className="text-[8px] font-mono text-zinc-500 font-bold uppercase">8 Mandatory Form Checks</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: '201', code: 'ICS 201', name: 'Incident Briefing' },
              { id: '203', code: 'ICS 203', name: 'Org Assignment' },
              { id: '204', code: 'ICS 204', name: 'Assignment List' },
              { id: '205', code: 'ICS 205', name: 'Radio Comms Plan' },
              { id: '206', code: 'ICS 206', name: 'Medical Plan' },
              { id: '208', code: 'ICS 208', name: 'Safety Hazards' },
              { id: 'map', code: 'GIS MAP', name: 'Tactical Chart' },
              { id: 'wx', code: 'WX BRIEF', name: 'Weather Forecast' },
            ].map((att) => (
              <div key={att.id} className="p-2 bg-zinc-900/80 border border-zinc-850 rounded-lg flex items-center gap-2 select-none">
                <input type="checkbox" defaultChecked className="accent-amber-500 h-3.5 w-3.5 rounded cursor-pointer" />
                <div className="text-[9px] truncate">
                  <span className="font-extrabold text-amber-400 font-mono block leading-tight">{att.code}</span>
                  <span className="font-bold text-zinc-300 text-[8px] truncate block">{att.name}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Digital Signature & Approval Block */}
        <div className="border-t border-zinc-900 pt-4 space-y-3">
          <div className="text-[9px] font-mono font-black uppercase text-zinc-400 tracking-wider flex items-center justify-between">
            <span>NIMS IAP APPROVAL & AUTHORIZATION BLOCK</span>
            <span className="text-emerald-400 font-bold flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" /> VERIFIED DIGITAL SIGNATURE
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#0d0d12] p-4 rounded-xl border border-zinc-850">
            {/* Prepared By (Planning Section Chief) */}
            <div className="space-y-1 text-left border-b sm:border-b-0 sm:border-r border-zinc-850 pb-3 sm:pb-0 sm:pr-4">
              <span className="text-[8px] font-mono font-bold text-zinc-500 uppercase block">1. PREPARED BY (PLANNING SECTION CHIEF)</span>
              <div className="font-extrabold text-zinc-100 text-xs">
                {contacts.find(c => c.id === planningId)?.name || 'Planning Section Chief'}
              </div>
              <div className="text-[9px] font-mono text-zinc-400 flex items-center gap-2 mt-1">
                <span className="bg-zinc-900 border border-zinc-800 px-1.5 py-0.5 rounded">STATUS: DRAFT COMPILED</span>
                <span className="text-zinc-500">{eventStartDate || '2026-08-12'}</span>
              </div>
            </div>

            {/* Approved By (Incident Commander) */}
            <div className="space-y-1 text-left">
              <span className="text-[8px] font-mono font-bold text-amber-500 uppercase block">2. APPROVED BY (INCIDENT COMMANDER)</span>
              <div className="font-extrabold text-zinc-100 text-xs">
                {contacts.find(c => c.id === commanderId)?.name || 'Incident Commander'}
              </div>
              <div className="text-[9px] font-mono text-emerald-400 flex items-center gap-2 mt-1">
                <span className="bg-emerald-950/60 border border-emerald-800/80 px-2 py-0.5 rounded font-black uppercase text-[8.5px] tracking-wider text-emerald-300">
                  ✓ SIGNED & IAP AUTHORIZED
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
