import React, { useState, useEffect } from 'react';
import { Headphones } from 'lucide-react';
import { collection, onSnapshot, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../../services/Firebase';
import { synthService } from '../../services/SynthService';
import { dataBus } from '../../services/DataBus';
import { getPTMilitaryTime } from '../../components/DesignSandbox';
import type { TacticalUnit, Incident } from './types';
import { DispatchLeftSidebar } from './DispatchLeftSidebar';
import { DispatchForm } from './DispatchForm';
import { IncidentQueue } from './IncidentQueue';
import { IncidentDetailModal } from './IncidentDetailModal';

const logToLedger = (title: string, severity: 'low' | 'medium' | 'high', notes: string) => {
  dataBus.broadcast({
    type: 'SYSTEM',
    origin: 'TACTICAL_DISPATCH_ENGINE',
    severity,
    payload: { message: `${title}: ${notes}` }
  });
};

export const DispatchContainer: React.FC = () => {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [activeTeams, setActiveTeams] = useState<TacticalUnit[]>([]);
  
  // Selection states (Shared between Left Sidebar and Center Form)
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [selectedAgencyIds, setSelectedAgencyIds] = useState<string[]>([]);
  const [customAgencies, setCustomAgencies] = useState<{ id: string; name: string }[]>([]);

  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);

  // Firestore listeners
  useEffect(() => {
    const unsubLocations = onSnapshot(collection(db, 'tactical_locations'), (snapshot) => {
      const list: Incident[] = [];
      snapshot.forEach(doc => {
        const data = doc.data();
        if (data.lat !== undefined && data.lng !== undefined) {
          list.push({ id: doc.id, ...data } as Incident);
        }
      });
      setIncidents(list);
    });

    const unsubUnits = onSnapshot(collection(db, 'tactical_units'), (snapshot) => {
      const list: TacticalUnit[] = [];
      snapshot.forEach(doc => {
        const data = doc.data();
        if (data.name && data.status === 'ACTIVE') {
          list.push({ id: doc.id, ...data } as TacticalUnit);
        }
      });
      setActiveTeams(list);
    });

    return () => {
      unsubLocations();
      unsubUnits();
    };
  }, []);

  // Recall team to staging area
  const handleRecallTeam = async (teamId: string, incident: Incident) => {
    synthService.playDropletSound();
    const team = activeTeams.find(t => t.id === teamId);
    if (!team) return;

    try {
      await updateDoc(doc(db, 'tactical_units', team.id), {
        targetId: 'staging',
        currentStep: 'staging',
        timeArrivedScene: null,
        timeAvailable: null
      });

      const teamNameDesc = `${team.name} (${team.type})`.toUpperCase();
      const updatedUnitsAssigned = (incident.unitsAssigned || []).filter(name => name.trim().toUpperCase() !== teamNameDesc.trim());
      
      await updateDoc(doc(db, 'tactical_locations', incident.id), {
        unitsAssigned: updatedUnitsAssigned
      });

      await logToLedger(
        `📦 [UNIT RECALLED] ${team.name} FROM ${incident.incidentTitle || incident.label}`,
        'low',
        `Tactical Unit [${team.name}] recalled and returned to Staging Area Pool.`
      );
    } catch (e: any) {
      console.error("🚨 [DISPATCH HUD]: Failed to recall team", e);
    }
  };

  // Cycle status of deployed unit on scene
  const handleCycleUnitStatus = async (teamId: string, targetIncident: Incident) => {
    const team = activeTeams.find(t => t.id === teamId);
    if (!team) return;

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    let updateFields: any = {};
    const timeStr = getPTMilitaryTime();
    let statusLine = '';

    if (!team.timeArrivedScene && !team.timeAvailable) {
      updateFields = { timeArrivedScene: nowTime, timeAvailable: null };
      statusLine = `${timeStr} - ${team.name.toUpperCase()} ARRIVED ON SCENE`;
    } else if (team.timeArrivedScene && !team.timeAvailable) {
      updateFields = { timeAvailable: nowTime };
      statusLine = `${timeStr} - ${team.name.toUpperCase()} RELEASED / CLEARED FROM SCENE`;
    } else {
      updateFields = { timeArrivedScene: null, timeAvailable: null };
      statusLine = `${timeStr} - ${team.name.toUpperCase()} RE-DISPATCHED EN ROUTE`;
    }

    try {
      await updateDoc(doc(db, 'tactical_units', team.id), updateFields);
      if (statusLine) {
        const currentDesc = targetIncident.description || '';
        await updateDoc(doc(db, 'tactical_locations', targetIncident.id), {
          description: currentDesc ? `${currentDesc}\n${statusLine}` : statusLine
        });
      }
      synthService.playDropletSound();
    } catch (e) {
      console.error("🚨 [STATUS CYCLE]: Failed to cycle team status", e);
    }
  };

  // Resolve/close incident and reset its teams to staging
  const handleResolveIncident = async (id: string, label: string, customNarrative?: string) => {
    synthService.playDropletSound();
    try {
      await deleteDoc(doc(db, 'tactical_locations', id));

      const teamsToReset = activeTeams.filter(t => t.targetId === id);
      for (const team of teamsToReset) {
        await updateDoc(doc(db, 'tactical_units', team.id), {
          targetId: 'staging',
          currentStep: 'staging',
          timeArrivedScene: null,
          timeAvailable: null
        });
      }

      const finalNarrative = customNarrative ? customNarrative.toUpperCase().trim() : "FIELD TEAMS RELEASED";
      const notesWithMetrics = `Incident Waypoint closed and archived: [${label}]. Disposition Status: [RESOLVED - ${finalNarrative}]`;

      await logToLedger(`✅ [INCIDENT RESOLVED] ${label}`, 'low', notesWithMetrics);
      setSelectedIncident(null);
    } catch (e) {
      console.error("🚨 [DISPATCH CONSOLE]: Incident clearance collapsed.", e);
    }
  };

  return (
    <div className="px-4 sm:px-6 pt-1 pb-6 h-full flex flex-col overflow-hidden space-y-4 relative select-none font-mono text-zinc-100 min-h-0">
      
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800 pb-4 shrink-0">
        <div className="flex flex-col">
          <h1 className="text-2xl font-black text-zinc-100 tracking-wider uppercase flex items-center gap-2.5">
            <Headphones size={26} className="text-[#E0A905] shrink-0" aria-hidden="true" />
            <span>Dispatch Console</span>
          </h1>
          <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider mt-1">Mobilize tactical NIMS responders and execute emergency dispatcher coordinates.</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="px-3 py-1.5 rounded-lg bg-zinc-950/60 border border-zinc-900 text-[10px] font-bold text-zinc-400 tracking-wider">
            ACTIVE WAYPOINTS: {incidents.length}
          </span>
        </div>
      </div>

      {/* 3-Column Work Grid (Completely Self-Contained & Non-overlapping) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 min-h-0 items-stretch overflow-hidden">
        
        {/* LEFT COLUMN: Mobilize Teams & Agencies (lg:col-span-3) */}
        <div className="lg:col-span-3 bg-zinc-950/40 border border-zinc-800/80 p-4 rounded-xl flex flex-col min-h-0 overflow-y-auto custom-scroll">
          <DispatchLeftSidebar 
            activeTeams={activeTeams}
            selectedTeamIds={selectedTeamIds}
            setSelectedTeamIds={setSelectedTeamIds}
            selectedAgencyIds={selectedAgencyIds}
            setSelectedAgencyIds={setSelectedAgencyIds}
            customAgencies={customAgencies}
            setCustomAgencies={setCustomAgencies}
          />
        </div>

        {/* CENTER COLUMN: Dispatch Input Form (lg:col-span-5) */}
        <div className="lg:col-span-5 flex flex-col min-h-0 overflow-y-auto custom-scroll">
          <DispatchForm 
            activeTeams={activeTeams}
            selectedTeamIds={selectedTeamIds}
            setSelectedTeamIds={setSelectedTeamIds}
            selectedAgencyIds={selectedAgencyIds}
            setSelectedAgencyIds={setSelectedAgencyIds}
            customAgencies={customAgencies}
          />
        </div>

        {/* RIGHT COLUMN: Active Dispatched Incident Waypoints (lg:col-span-4) */}
        <div className="lg:col-span-4 bg-zinc-950/40 border border-zinc-800/80 p-4 rounded-xl flex flex-col min-h-0 overflow-y-auto custom-scroll">
          <IncidentQueue 
            incidents={incidents} 
            activeTeams={activeTeams}
            onSelectIncident={setSelectedIncident}
          />
        </div>
      </div>

      {selectedIncident && (
        <IncidentDetailModal 
          incident={selectedIncident}
          activeTeams={activeTeams}
          onClose={() => setSelectedIncident(null)}
          onRecallTeam={(teamId) => handleRecallTeam(teamId, selectedIncident)}
          onCycleStatus={(teamId) => handleCycleUnitStatus(teamId, selectedIncident)}
          onResolve={(id, label, notes) => handleResolveIncident(id, label, notes)}
        />
      )}
    </div>
  );
};
