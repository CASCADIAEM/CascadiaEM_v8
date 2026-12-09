import React from 'react';
import { Users } from 'lucide-react';

interface Contact {
  id: string;
  name: string;
  role: string;
  phone: string;
  email: string;
}

interface Step3StaffingProps {
  commanderId: string;
  setCommanderId: (id: string) => void;
  operationsId: string;
  setOperationsId: (id: string) => void;
  planningId: string;
  setPlanningId: (id: string) => void;
  logisticsId: string;
  setLogisticsId: (id: string) => void;
  financeId: string;
  setFinanceId: (id: string) => void;
  safetyId: string;
  setSafetyId: (id: string) => void;
  pioId: string;
  setPIOId: (id: string) => void;
  liaisonId: string;
  setLiaisonId: (id: string) => void;
  contacts: Contact[];
}

export const Step3Staffing: React.FC<Step3StaffingProps> = ({
  commanderId,
  setCommanderId,
  operationsId,
  setOperationsId,
  planningId,
  setPlanningId,
  logisticsId,
  setLogisticsId,
  financeId,
  setFinanceId,
  safetyId,
  setSafetyId,
  pioId,
  setPIOId,
  liaisonId,
  setLiaisonId,
  contacts
}) => {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 border-b border-zinc-900 pb-3">
        <Users size={18} className="text-amber-500" />
        <h2 className="text-md font-extrabold uppercase text-zinc-100 tracking-wide">STEP 3: Command Structure (NIMS / ICS Roles)</h2>
      </div>
      <p className="text-xs text-zinc-500 font-bold leading-normal">
        Bind physical responders in our directories to official NIMS Command & General Staff roles.
      </p>

      {/* Section 1: Incident Commander & Command Staff */}
      <div className="space-y-3 pt-1">
        <div className="text-[10px] font-extrabold text-amber-500 uppercase tracking-widest border-b border-zinc-900 pb-1">
          COMMAND STAFF
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[10px] font-extrabold uppercase text-zinc-400 tracking-wider block">Incident Commander (IC)</label>
            <select 
              value={commanderId} 
              onChange={e => setCommanderId(e.target.value)}
              className="eoc-input bg-zinc-950 text-xs font-bold cursor-pointer"
            >
              {contacts.map(c => (
                <option key={c.id} value={c.id}>{c.name} ({c.role})</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-extrabold uppercase text-zinc-400 tracking-wider block">Incident Safety Officer (SOF)</label>
            <select 
              value={safetyId} 
              onChange={e => setSafetyId(e.target.value)}
              className="eoc-input bg-zinc-950 text-xs font-bold cursor-pointer"
            >
              {contacts.map(c => (
                <option key={c.id} value={c.id}>{c.name} ({c.role})</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-extrabold uppercase text-zinc-400 tracking-wider block">Public Information Officer (PIO)</label>
            <select 
              value={pioId} 
              onChange={e => setPIOId(e.target.value)}
              className="eoc-input bg-zinc-950 text-xs font-bold cursor-pointer"
            >
              {contacts.map(c => (
                <option key={c.id} value={c.id}>{c.name} ({c.role})</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-extrabold uppercase text-zinc-400 tracking-wider block">Liaison Officer (LNO)</label>
            <select 
              value={liaisonId} 
              onChange={e => setLiaisonId(e.target.value)}
              className="eoc-input bg-zinc-950 text-xs font-bold cursor-pointer"
            >
              {contacts.map(c => (
                <option key={c.id} value={c.id}>{c.name} ({c.role})</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Section 2: General Staff Section Chiefs */}
      <div className="space-y-3 pt-2">
        <div className="text-[10px] font-extrabold text-amber-500 uppercase tracking-widest border-b border-zinc-900 pb-1">
          GENERAL STAFF (SECTION CHIEFS)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[10px] font-extrabold uppercase text-zinc-400 tracking-wider block">Operations Section Chief (OPS)</label>
            <select 
              value={operationsId} 
              onChange={e => setOperationsId(e.target.value)}
              className="eoc-input bg-zinc-950 text-xs font-bold cursor-pointer"
            >
              {contacts.map(c => (
                <option key={c.id} value={c.id}>{c.name} ({c.role})</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-extrabold uppercase text-zinc-400 tracking-wider block">Planning Section Chief (PLAN)</label>
            <select 
              value={planningId} 
              onChange={e => setPlanningId(e.target.value)}
              className="eoc-input bg-zinc-950 text-xs font-bold cursor-pointer"
            >
              {contacts.map(c => (
                <option key={c.id} value={c.id}>{c.name} ({c.role})</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-extrabold uppercase text-zinc-400 tracking-wider block">Logistics Section Chief (LOG)</label>
            <select 
              value={logisticsId} 
              onChange={e => setLogisticsId(e.target.value)}
              className="eoc-input bg-zinc-950 text-xs font-bold cursor-pointer"
            >
              {contacts.map(c => (
                <option key={c.id} value={c.id}>{c.name} ({c.role})</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-extrabold uppercase text-zinc-400 tracking-wider block">Finance / Admin Section Chief (FIN)</label>
            <select 
              value={financeId} 
              onChange={e => setFinanceId(e.target.value)}
              className="eoc-input bg-zinc-950 text-xs font-bold cursor-pointer"
            >
              {contacts.map(c => (
                <option key={c.id} value={c.id}>{c.name} ({c.role})</option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
};
