import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, 
  Shield, 
  Search, 
  Plus, 
  Trash2, 
  Truck, 
  Activity, 
  UserPlus, 
  Box, 
  Filter,
  X,
  FileText,
  Printer,
  CheckCircle2,
  AlertCircle,
  Edit3,
  LayoutList,
  LayoutGrid,
  ShieldCheck,
  UserCheck,
  Clock,
  Flame,
  Wrench,
  Building2
} from 'lucide-react';
import { dataBus } from '../services/DataBus';
import { 
  CanvaSelect
} from '../components/DesignSandbox';
import type { ICSResource } from './ResourcesManager';
import { INITIAL_CONTACTS } from './ContactManager';


// ==========================================
// 📋 STRUCTURAL TYPING SCHEMAS matching systems
// ==========================================
interface Responder {
  id: string;
  name: string;
  callsign: string;
  role: string;
  agency: string;
  status: 'ACTIVE' | 'STANDBY' | 'DEMOBILIZED';
  teamId?: string | null;
}



interface VerificationLogEntry {
  timestamp: string;
  user: string;
  note: string;
}

interface TacticalUnit {
  id: string;
  code: string;
  name: string;
  unitClass: string;
  status: 'DEPLOYED' | 'STAGING AREA POOL' | 'ASSIGNED' | 'EN ROUTE' | 'ON SCENE' | 'UNAVAILABLE' | 'OUT OF SERVICE' | string;
  leaderId: string | null;
  radioFreq: string;
  operationalPeriod: string;
  workLocation: string;
  specialInstructions: string;
  verified: boolean;
  verificationLog: VerificationLogEntry[];
  checks: {
    radio: boolean;
    safety: boolean;
    assets: boolean;
    leader: boolean;
  };
  members: string[]; // Roster responder IDs from contacts_list
  assignedResourceIds?: string[]; // Asset IDs from ics_resources
  targetId: 'staging' | 'field_ops' | 'medical' | string; // Division lane / incident mapping
  mission?: string | null;
  tenant_id: 'cascadia_em';
  createdAt: string;
}

// Low-Code NIMS Class Categories for assembly list
const ICS_UNIT_CLASSES = [
  {
    category: 'MICRO / SUB-UNIT LEVEL',
    options: [
      { value: 'SINGLE RESOURCE', label: 'Single Resource (Individual Assignment)', desc: '1 Person with assigned role' },
      { value: 'SQUAD / CREW', label: 'Squad / Crew (2-5 Personnel)', desc: 'Small tactical element' }
    ]
  },
  {
    category: 'STANDARD TACTICAL TEAMS',
    options: [
      { value: 'STRIKE TEAM', label: 'Strike Team (Personnel)', desc: 'Same kind & type resources' },
      { value: 'TASK FORCE', label: 'Task Force (Mixed Discipline)', desc: 'Combination of mixed disciplines' }
    ]
  },
  {
    category: 'OPERATIONAL & FUNCTIONAL UNITS',
    options: [
      { value: 'FUNCTIONAL GROUP', label: 'Functional Group (Specific Operation)', desc: 'Organized by operational function' },
      { value: 'GEOGRAPHIC DIVISION', label: 'Geographic Division / Sector', desc: 'Organized by boundary zone' },
      { value: 'SUPPORT UNIT', label: 'Support Unit (Logistics / Admin)', desc: 'Logistical or administrative support' }
    ]
  },
  {
    category: 'COMMAND & SUPERVISORY ELEMENTS',
    options: [
      { value: 'COMMAND ELEMENT', label: 'Command Element / Staff Unit', desc: 'Direct support to Incident Command' },
      { value: 'STAGING POOL', label: 'Staging / Standby Resource Pool', desc: 'Grouped personnel awaiting assignment' }
    ]
  }
];



const getResourceIcon = (kind: string, category: string) => {
  const k = kind.toLowerCase();
  const c = category.toLowerCase();
  if (k.includes('medic') || k.includes('ambulance') || k.includes('health') || k.includes('rescue')) {
    return <Activity className="text-red-400 shrink-0" size={12} />;
  }
  if (k.includes('fire') || k.includes('tender') || k.includes('engine') || k.includes('hazmat')) {
    return <Flame className="text-orange-400 shrink-0" size={12} />;
  }
  if (k.includes('police') || k.includes('security') || k.includes('sheriff') || k.includes('patrol')) {
    return <Shield className="text-blue-400 shrink-0" size={12} />;
  }
  if (c === 'facility' || k.includes('station') || k.includes('base') || k.includes('shelter')) {
    return <Building2 className="text-emerald-400 shrink-0" size={12} />;
  }
  if (k.includes('truck') || k.includes('vehicle')) {
    return <Truck className="text-amber-400 shrink-0" size={12} />;
  }
  return <Wrench className="text-zinc-400 shrink-0" size={12} />;
};

// ==========================================
// 🚀 EXPORTED MAIN TEAMS MANAGER MODULE
// ==========================================
export const TacticalTeams: React.FC = () => {

  // Unified Reactive System States
  const [responders, setResponders] = useState<Responder[]>([]);
  const [teams, setTeams] = useState<TacticalUnit[]>([]);

  const [resources, setResources] = useState<ICSResource[]>([]);

  // Presentation View Settings
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [modalTab, setModalTab] = useState<'reconciliation' | 'verification' | 'ics204'>('reconciliation');
  const [isAssemblyOpen, setIsAssemblyOpen] = useState(false);

  // Search & Filtration
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedRowIds, setSelectedRowIds] = useState<string[]>([]);

  // Drawer / Assemble Form Fields
  const [newUnitName, setNewUnitName] = useState('');
  const [newUnitClass, setNewUnitClass] = useState('STRIKE TEAM');
  const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>([]);

  // Sync state cleanly with central PubSub DataBus
  const syncFromCache = () => {
    // 1. Synchronize Responders (contacts_list)
    let cachedContacts = dataBus.getCache<any[]>('contacts_list');
    if (!cachedContacts || cachedContacts.length === 0) {
      cachedContacts = INITIAL_CONTACTS;
    }
    const mappedResponders = cachedContacts.map(c => ({
      id: String(c.id),
      name: (c.name || '').toUpperCase(),
      callsign: (c.professionalProfile?.callSign || `CON-${c.id}`).toUpperCase(),
      role: (c.role || 'FIELD OPS').toUpperCase(),
      agency: (c.professionalProfile?.titleRank || 'CASCADIA EM').toUpperCase(),
      status: c.status === 'INACTIVE' ? 'DEMOBILIZED' : c.status || 'STANDBY',
      teamId: c.teamId || null,
      skills: c.professionalProfile?.esf ? [c.professionalProfile.esf] : ['BLS', 'First Aid']
    }));
    setResponders(mappedResponders.filter(r => r.status !== 'DEMOBILIZED'));

    // 2. Synchronize Tactical Units (teams)
    let cachedUnits = dataBus.getCache<any[]>('tactical_units') || [];
    const sanitizedUnits = cachedUnits.map(u => ({
      id: u.id,
      code: u.code || `UT-${u.id.split('-')[1] || Math.floor(100+Math.random()*900)}`,
      name: (u.name || '').toUpperCase(),
      unitClass: u.unitClass || u.type || 'STRIKE TEAM',
      status: u.status || 'STAGING AREA POOL',
      leaderId: u.leaderId || (u.members && u.members[0]) || null,
      radioFreq: u.radioFreq || '154.280 MHz (Tactical 4)',
      operationalPeriod: u.operationalPeriod || '2026-07-24 07:00 to 19:00',
      workLocation: u.workLocation || (u.targetId === 'staging' ? 'Staging Area Alpha' : 'Incident Zone'),
      specialInstructions: u.specialInstructions || 'Standard operational safety rules apply.',
      verified: !!u.verified,
      verificationLog: u.verificationLog || [],
      checks: u.checks || { radio: true, safety: true, assets: true, leader: !!u.leaderId },
      members: u.members || [],
      assignedResourceIds: u.assignedResourceIds || [],
      targetId: u.targetId || 'staging',
      mission: u.mission || null,
      tenant_id: 'cascadia_em' as const,
      createdAt: u.createdAt || new Date().toISOString()
    }));
    setTeams(sanitizedUnits.filter(t => t.status !== 'DEMOBILIZED'));



    // 4. Synchronize Physical Resources (ics_resources)
    let cachedResources = dataBus.getCache<ICSResource[]>('ics_resources') || [];
    setResources(cachedResources);
  };

  useEffect(() => {
    syncFromCache();
    const unsubscribe = dataBus.subscribe((packet) => {
      if (packet.type === 'SYSTEM' && packet.payload?.entity) {
        syncFromCache();
      }
    });
    return () => unsubscribe();
  }, []);

  // Update mutations back to central Cache and trigger notifications
  const updateContactsInCache = (updatedResponders: Responder[]) => {
    const cachedContacts = dataBus.getCache<any[]>('contacts_list') || [];
    const newContacts = cachedContacts.map(c => {
      const match = updatedResponders.find(r => r.id === String(c.id));
      if (match) {
        return {
          ...c,
          teamId: match.teamId,
          status: match.status === 'DEMOBILIZED' ? 'INACTIVE' : match.status
        };
      }
      return c;
    });
    dataBus.setCache('contacts_list', newContacts);
    dataBus.broadcast({
      type: 'SYSTEM',
      origin: 'TACTICAL_TEAMS_ENGINE',
      payload: { entity: 'contacts_list', action: 'update' },
      severity: 'low'
    });
  };

  const updateResourcesInCache = (updatedResources: ICSResource[]) => {
    dataBus.setCache('ics_resources', updatedResources);
    dataBus.broadcast({
      type: 'SYSTEM',
      origin: 'TACTICAL_TEAMS_ENGINE',
      payload: { entity: 'ics_resources', action: 'update' },
      severity: 'low'
    });
  };

  const updateTeamsInCache = (updatedUnits: TacticalUnit[]) => {
    dataBus.setCache('tactical_units', updatedUnits);
    dataBus.broadcast({
      type: 'SYSTEM',
      origin: 'TACTICAL_TEAMS_ENGINE',
      payload: { entity: 'tactical_units', action: 'update' },
      severity: 'low'
    });
  };

  const logToLedger = (title: string, severity: 'low' | 'medium' | 'high', notes: string) => {
    dataBus.broadcast({
      type: 'SYSTEM',
      origin: 'TACTICAL_TEAMS_ENGINE',
      severity: severity,
      payload: { message: `${title}: ${notes}` }
    });
  };

  // Memoized lists and filters
  const filteredUnits = useMemo(() => {
    return teams.filter(u => {
      const matchesSearch = u.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            u.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesClass = classFilter === 'ALL' || u.unitClass === classFilter;
      const matchesStatus = statusFilter === 'ALL' || u.status === statusFilter;
      return matchesSearch && matchesClass && matchesStatus;
    });
  }, [teams, searchQuery, classFilter, statusFilter]);

  const unassignedPersonnel = useMemo(() => {
    return responders.filter(p => !p.teamId || p.teamId === 'UNASSIGNED');
  }, [responders]);

  const activeUnit = useMemo(() => {
    return teams.find(u => u.id === selectedUnitId) || null;
  }, [teams, selectedUnitId]);



  // Operational Actions & handlers
  const handleAssembleUnit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUnitName.trim()) return;

    const prefix = newUnitClass.split(' ')[0].substring(0, 4).toUpperCase();
    const randomNum = Math.floor(Math.random() * 90) + 10;
    const unitId = `TEAM-${Date.now()}`;
    const code = `${prefix}-${randomNum}`;
    
    const newUnit: TacticalUnit = {
      id: unitId,
      code: code,
      name: newUnitName.trim().toUpperCase(),
      unitClass: newUnitClass,
      status: 'STAGING AREA POOL',
      leaderId: null,
      radioFreq: '154.280 MHz (Tactical 4)',
      operationalPeriod: '2026-07-24 07:00 to 19:00',
      workLocation: 'Staging Area Alpha',
      specialInstructions: 'Standard operational safety rules apply.',
      verified: false,
      verificationLog: [],
      checks: { radio: false, safety: false, assets: false, leader: false },
      members: [],
      assignedResourceIds: selectedAssetIds,
      targetId: 'staging',
      mission: 'GENERAL SUPPORT',
      tenant_id: 'cascadia_em',
      createdAt: new Date().toISOString()
    };

    // Update assets assigned
    if (selectedAssetIds.length > 0) {
      const updatedRes = resources.map(a => 
        selectedAssetIds.includes(a.id) 
          ? { ...a, status: 'ASSIGNED' as const, status_updated_at: new Date().toISOString() } 
          : a
      );
      updateResourcesInCache(updatedRes);
    }

    const updatedTeams = [...teams, newUnit];
    updateTeamsInCache(updatedTeams);

    logToLedger(
      `📦 [UNIT ASSEMBLED]`,
      'medium',
      `Assembled Tactical Unit [${newUnit.name}] (${newUnit.unitClass}) code [${code}] with assigned assets: ${selectedAssetIds.join(', ') || 'NONE'}.`
    );

    setNewUnitName('');
    setSelectedAssetIds([]);
    setIsAssemblyOpen(false);
  };

  const handleStatusChange = (unitId: string, newStatus: string) => {
    const updated = teams.map(u => {
      if (u.id === unitId) {
        const targetId = newStatus === 'DEPLOYED' || newStatus === 'ON SCENE' ? 'field_ops' : 'staging';
        return { ...u, status: newStatus, targetId };
      }
      return u;
    });
    updateTeamsInCache(updated);
  };

  const handleToggleVerify = (unitId: string) => {
    const updated = teams.map(u => {
      if (u.id === unitId) {
        const nextState = !u.verified;
        const newLog = [...u.verificationLog];
        if (nextState) {
          newLog.unshift({
            timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
            user: 'Watch Commander',
            note: 'Manual NIMS compliance check and unit sign-off verified.'
          });
        }
        return { 
          ...u, 
          verified: nextState, 
          verificationLog: newLog,
          checks: { radio: true, safety: true, assets: true, leader: !!u.leaderId }
        };
      }
      return u;
    });
    updateTeamsInCache(updated);
  };

  const handleAssignPersonnel = (personId: string, unitId: string) => {
    // Unassign from old team if any
    const updatedResponders = responders.map(r => {
      if (r.id === personId) {
        return { ...r, teamId: unitId };
      }
      return r;
    });

    const updatedTeams = teams.map(u => {
      if (u.id === unitId) {
        const exists = u.members.includes(personId);
        const members = exists ? u.members : [...u.members, personId];
        return { ...u, members, checks: { ...u.checks, leader: u.leaderId ? true : members.length > 0 } };
      }
      // remove from other units
      if (u.members.includes(personId)) {
        return { 
          ...u, 
          members: u.members.filter(id => id !== personId),
          leaderId: u.leaderId === personId ? null : u.leaderId
        };
      }
      return u;
    });

    updateTeamsInCache(updatedTeams);
    updateContactsInCache(updatedResponders);
  };

  const handleUnassignPersonnel = (personId: string) => {
    const updatedResponders = responders.map(r => {
      if (r.id === personId) {
        return { ...r, teamId: null };
      }
      return r;
    });

    const updatedTeams = teams.map(u => {
      if (u.members.includes(personId)) {
        const nextMembers = u.members.filter(id => id !== personId);
        const nextLeader = u.leaderId === personId ? null : u.leaderId;
        return { 
          ...u, 
          members: nextMembers, 
          leaderId: nextLeader,
          checks: { ...u.checks, leader: !!nextLeader }
        };
      }
      return u;
    });

    updateTeamsInCache(updatedTeams);
    updateContactsInCache(updatedResponders);
  };

  const handleSetUnitLeader = (unitId: string, personId: string) => {
    const updatedTeams = teams.map(u => {
      if (u.id === unitId) {
        return { 
          ...u, 
          leaderId: personId,
          checks: { ...u.checks, leader: !!personId }
        };
      }
      return u;
    });
    updateTeamsInCache(updatedTeams);
  };

  const handleAssignAssetToUnit = (assetId: string, unitId: string) => {
    const asset = resources.find(r => r.id === assetId);
    const unit = teams.find(t => t.id === unitId);
    if (!asset || !unit) return;

    // Strike Team homogeneous check
    if (unit.unitClass === 'STRIKE TEAM' && unit.assignedResourceIds && unit.assignedResourceIds.length > 0) {
      const firstId = unit.assignedResourceIds[0];
      const existing = resources.find(r => r.id === firstId);
      if (existing && (existing.kind !== asset.kind || existing.typing !== asset.typing)) {
        alert(`⚠️ STRIKE TEAM RULE VIOLATION:\nAll assets in Strike Team [${unit.name}] must match functional Kind [${existing.kind}] and Typing [${existing.typing}].`);
        return;
      }
    }

    const updatedTeams = teams.map(t => {
      if (t.id === unitId) {
        const current = t.assignedResourceIds || [];
        if (!current.includes(assetId)) {
          return { ...t, assignedResourceIds: [...current, assetId] };
        }
      }
      return t;
    });

    const updatedRes = resources.map(res => {
      if (res.id === assetId) {
        return { ...res, status: 'ASSIGNED' as const, status_updated_at: new Date().toISOString() };
      }
      return res;
    });

    updateTeamsInCache(updatedTeams);
    updateResourcesInCache(updatedRes);
  };

  const handleRemoveAssetFromUnit = (assetId: string, unitId: string) => {
    const updatedTeams = teams.map(t => {
      if (t.id === unitId) {
        const current = t.assignedResourceIds || [];
        return { ...t, assignedResourceIds: current.filter(id => id !== assetId) };
      }
      return t;
    });

    const updatedRes = resources.map(res => {
      if (res.id === assetId) {
        return { ...res, status: 'AVAILABLE' as const, status_updated_at: new Date().toISOString() };
      }
      return res;
    });

    updateTeamsInCache(updatedTeams);
    updateResourcesInCache(updatedRes);
  };

  const handleToggleRowSelection = (unitId: string) => {
    setSelectedRowIds(prev => 
      prev.includes(unitId) ? prev.filter(id => id !== unitId) : [...prev, unitId]
    );
  };

  const handleBulkVerify = () => {
    const updated = teams.map(u => {
      if (selectedRowIds.includes(u.id)) {
        return {
          ...u,
          verified: true,
          checks: { radio: true, safety: true, assets: true, leader: !!u.leaderId }
        };
      }
      return u;
    });
    updateTeamsInCache(updated);
    setSelectedRowIds([]);
  };

  const handleBulkSetStatus = (newStatus: string) => {
    const updated = teams.map(u => {
      if (selectedRowIds.includes(u.id)) {
        const targetId = newStatus === 'DEPLOYED' || newStatus === 'ON SCENE' ? 'field_ops' : 'staging';
        return { ...u, status: newStatus, targetId };
      }
      return u;
    });
    updateTeamsInCache(updated);
    setSelectedRowIds([]);
  };

  const handleDisbandTeam = (unitId: string) => {
    const team = teams.find(t => t.id === unitId);
    if (!team) return;

    if (!confirm(`Are you sure you want to DISBAND unit [${team.name}]? \nAll rostered crew and resources will be returned back to the Single Resource pool.`)) return;

    const updatedResponders = responders.map(r => {
      if (team.members.includes(r.id)) {
        return { ...r, teamId: null };
      }
      return r;
    });

    const assetsToRelease = team.assignedResourceIds || [];
    const updatedRes = resources.map(res => {
      if (assetsToRelease.includes(res.id)) {
        return { ...res, status: 'AVAILABLE' as const, status_updated_at: new Date().toISOString() };
      }
      return res;
    });

    const updatedTeams = teams.map(t => {
      if (t.id === unitId) {
        return { ...t, status: 'DEMOBILIZED', targetId: 'demobilized' } as any;
      }
      return t;
    });

    updateTeamsInCache(updatedTeams);
    updateContactsInCache(updatedResponders);
    updateResourcesInCache(updatedRes);

    logToLedger(
      `📦 [UNIT DISBANDED]`,
      'medium',
      `Disbanded Tactical Unit [${team.name}] (${team.unitClass}). Roster returned to pool.`
    );
  };

  return (
    <div className="space-y-6 h-full flex flex-col min-h-0 selection:bg-amber-500 selection:text-black">
      
      {/* Module Header Title & Counters */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-zinc-900 pb-4 gap-4 print:hidden">
        <div>
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-amber-500/10 border border-amber-500/30 rounded-lg">
              <Users className="w-6 h-6 text-amber-400" />
            </div>
            <h1 className="text-2xl font-black tracking-wider text-amber-500 uppercase font-sans">
              TEAMS MANAGER
            </h1>
          </div>
          <p className="text-[10px] text-zinc-400 tracking-wide mt-1 pl-1 uppercase font-mono">
            ICS-204 DYNAMIC UNITS ASSEMBLY & MULTI-AGENCY ROSTERS
          </p>
        </div>

        <div className="flex items-center space-x-3 text-xs font-mono">
          <div className="bg-zinc-950 border border-zinc-900 px-3 py-2 rounded-lg flex items-center space-x-2">
            <span className="text-zinc-500 text-[10px]">UNASSIGNED POOL:</span>
            <span className="bg-amber-500/20 text-amber-400 px-2.5 py-0.5 rounded font-bold border border-amber-500/20 text-[10px]">
              {unassignedPersonnel.length} READY
            </span>
          </div>
          <div className="bg-zinc-950 border border-zinc-900 px-3 py-2 rounded-lg flex items-center space-x-2">
            <span className="text-zinc-500 text-[10px]">TOTAL UNITS:</span>
            <span className="bg-emerald-500/20 text-emerald-400 px-2.5 py-0.5 rounded font-bold border border-emerald-500/20 text-[10px]">
              {teams.length} ACTIVE
            </span>
          </div>
          <button
            onClick={() => setIsAssemblyOpen(true)}
            className="bg-amber-500 hover:bg-amber-400 text-black font-black px-4 py-2 rounded-lg flex items-center space-x-2 uppercase tracking-wider transition active:scale-95 shadow-lg shadow-amber-500/10 cursor-pointer text-[10px]"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>ASSEMBLE NEW UNIT</span>
          </button>
        </div>
      </div>

      {/* Main Directory Layout Container */}
      <div className="bg-zinc-950 border border-zinc-900 rounded-xl overflow-hidden shadow-2xl print:hidden flex-1 flex flex-col min-h-0">
        
        {/* Resource Directory High Contrast Header Banner */}
        <div className="bg-gradient-to-r from-emerald-950/80 via-zinc-950/60 to-zinc-950 border-b border-emerald-500/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center space-x-3 font-mono">
            <span className="text-emerald-400 text-sm">⚡</span>
            <h2 className="text-xs font-black tracking-widest text-emerald-300 uppercase">
              ACTIVE RESOURCE DIRECTORY
            </h2>
          </div>
          
          {/* View Modes Switcher */}
          <div className="flex items-center space-x-3 shrink-0">
            <div className="bg-[#0b0c0f] p-1 rounded-lg border border-zinc-900 flex items-center space-x-1">
              <button
                onClick={() => setViewMode('table')}
                className={`px-3 py-1 rounded-md text-[10px] font-black flex items-center space-x-1.5 transition ${
                  viewMode === 'table' ? 'bg-amber-500 text-black shadow' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>LIST VIEW</span>
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`px-3 py-1 rounded-md text-[10px] font-black flex items-center space-x-1.5 transition ${
                  viewMode === 'grid' ? 'bg-amber-500 text-black shadow' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>DETAIL VIEW</span>
              </button>
            </div>
          </div>
        </div>

        {/* Dynamic Filters Control Bar */}
        <div className="bg-[#090a0d] border-b border-zinc-900 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-3 flex-1 font-mono">
            
            {/* Search Input */}
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="SEARCH UNIT CODE, NAME OR CALLSIGN..."
                className="w-full bg-zinc-950 border border-zinc-900 rounded-lg pl-9 pr-3 py-2 text-[10px] text-white placeholder-zinc-600 focus:outline-none focus:border-amber-500 uppercase font-bold"
              />
            </div>

            {/* Structural Class Filter */}
            <div className="flex items-center space-x-2">
              <Filter className="w-3.5 h-3.5 text-zinc-500" />
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="bg-zinc-950 border border-zinc-900 text-zinc-300 text-[10px] rounded-lg px-2.5 py-2 focus:outline-none focus:border-amber-500 font-bold"
              >
                <option value="ALL">ALL CLASS STRUCTURES</option>
                <option value="STRIKE TEAM">STRIKE TEAM</option>
                <option value="TASK FORCE">TASK FORCE</option>
                <option value="FUNCTIONAL GROUP">FUNCTIONAL GROUP</option>
                <option value="GEOGRAPHIC DIVISION">GEOGRAPHIC DIVISION</option>
                <option value="COMMAND ELEMENT">COMMAND ELEMENT</option>
                <option value="SINGLE RESOURCE">SINGLE RESOURCE</option>
                <option value="SQUAD / CREW">SQUAD / CREW</option>
              </select>
            </div>

            {/* Operational Status Filter */}
            <div className="flex items-center space-x-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-zinc-950 border border-zinc-900 text-zinc-300 text-[10px] rounded-lg px-2.5 py-2 focus:outline-none focus:border-amber-500 font-bold"
              >
                <option value="ALL">ALL STATUS STATES</option>
                <option value="STAGING AREA POOL">STAGING AREA POOL</option>
                <option value="ASSIGNED">ASSIGNED</option>
                <option value="DEPLOYED">DEPLOYED</option>
                <option value="EN ROUTE">EN ROUTE</option>
                <option value="ON SCENE">ON SCENE</option>
                <option value="UNAVAILABLE">UNAVAILABLE</option>
                <option value="OUT OF SERVICE">OUT OF SERVICE</option>
              </select>
            </div>
          </div>

          {/* Bulk Selection Operations Action Bar */}
          {selectedRowIds.length > 0 && (
            <div className="flex items-center space-x-2 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-lg font-mono animate-in slide-in-from-right duration-200 shrink-0">
              <span className="text-amber-400 font-black text-[10px]">{selectedRowIds.length} SELECTED:</span>
              <button
                onClick={handleBulkVerify}
                className="bg-emerald-500 hover:bg-emerald-400 text-black px-2.5 py-1 rounded font-black text-[9px] uppercase tracking-wider transition active:scale-95 cursor-pointer"
              >
                BULK VERIFY
              </button>
              <button
                onClick={() => handleBulkSetStatus('DEPLOYED')}
                className="bg-amber-500 hover:bg-amber-400 text-black px-2.5 py-1 rounded font-black text-[9px] uppercase tracking-wider transition active:scale-95 cursor-pointer"
              >
                SET DEPLOYED
              </button>
              <button
                onClick={() => setSelectedRowIds([])}
                className="p-1 hover:bg-zinc-900 rounded text-zinc-400 hover:text-white transition"
              >
                <X size={12} />
              </button>
            </div>
          )}
        </div>

        {/* VIEW 1: DATA LIST GRID (TABLE VIEW) */}
        {viewMode === 'table' && (
          <div className="flex-1 overflow-y-auto min-h-0 custom-scroll">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0b0c0f] border-b border-zinc-900 text-[10px] font-mono text-zinc-500 uppercase tracking-widest sticky top-0 z-10">
                  <th className="py-3 px-4 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={selectedRowIds.length === filteredUnits.length && filteredUnits.length > 0}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedRowIds(filteredUnits.map(u => u.id));
                        } else {
                          setSelectedRowIds([]);
                        }
                      }}
                      className="rounded border-zinc-800 bg-zinc-950 text-amber-500 focus:ring-0 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-4">UNIT STATUS</th>
                  <th className="py-3 px-4">CALLSIGN CODE</th>
                  <th className="py-3 px-4">UNIT TITLE & CLASS</th>
                  <th className="py-3 px-4">UNIT LEADER & ROSTER COUNT</th>
                  <th className="py-3 px-4">ASSIGNED PHYSICAL ASSETS</th>
                  <th className="py-3 px-4">SAFETY COMPLIANCE STATE</th>
                  <th className="py-3 px-4 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900 text-xs font-mono">
                {filteredUnits.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-zinc-600 italic">
                      NO ACTIVE TACTICAL UNITS FOUND MATCHING THE APPLIED CRITERIA
                    </td>
                  </tr>
                ) : (
                  filteredUnits.map(unit => {
                    const crewCount = unit.members.length;
                    const unitAssets = resources.filter(a => (unit.assignedResourceIds || []).includes(a.id));
                    const leader = responders.find(p => p.id === unit.leaderId);
                    const isSelected = selectedRowIds.includes(unit.id);

                    return (
                      <tr 
                        key={unit.id}
                        className={`hover:bg-zinc-900/30 transition-all duration-150 group cursor-pointer ${
                          isSelected ? 'bg-amber-500/5' : ''
                        }`}
                        onClick={() => {
                          setSelectedUnitId(unit.id);
                          setModalTab('reconciliation');
                        }}
                      >
                        <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleRowSelection(unit.id)}
                            className="rounded border-zinc-800 bg-zinc-950 text-amber-500 focus:ring-0 cursor-pointer"
                          />
                        </td>

                        <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                          <select
                            value={unit.status}
                            onChange={(e) => handleStatusChange(unit.id, e.target.value)}
                            className={`text-[9px] font-black uppercase rounded-lg px-2.5 py-1 border transition cursor-pointer outline-none ${
                              unit.status === 'DEPLOYED' || unit.status === 'ON SCENE'
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                : unit.status === 'STAGING AREA POOL'
                                ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                : unit.status === 'ASSIGNED' || unit.status === 'EN ROUTE'
                                ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                                : 'bg-zinc-900 text-zinc-400 border-zinc-800'
                            }`}
                          >
                            <option value="STAGING AREA POOL" className="bg-zinc-950 text-amber-400">STAGING</option>
                            <option value="ASSIGNED" className="bg-zinc-950 text-blue-400">ASSIGNED</option>
                            <option value="DEPLOYED" className="bg-zinc-950 text-emerald-400">DEPLOYED</option>
                            <option value="EN ROUTE" className="bg-zinc-950 text-blue-400">EN ROUTE</option>
                            <option value="ON SCENE" className="bg-zinc-950 text-cyan-400">ON SCENE</option>
                            <option value="UNAVAILABLE" className="bg-zinc-950 text-red-400">UNAVAILABLE</option>
                            <option value="OUT OF SERVICE" className="bg-zinc-950 text-purple-400">OUT OF SERVICE</option>
                          </select>
                        </td>

                        <td className="py-3 px-4 font-black text-amber-400">
                          <span className="text-[13px] tracking-widest">[{unit.code}]</span>
                        </td>

                        <td className="py-3 px-4">
                          <div className="font-extrabold text-zinc-100 uppercase tracking-wide">{unit.name}</div>
                          <div className="text-[8px] text-zinc-500 tracking-widest uppercase mt-0.5">{unit.unitClass}</div>
                        </td>

                        <td className="py-3 px-4">
                          {leader ? (
                            <div className="flex items-center space-x-2">
                              <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                              <span className="font-bold text-zinc-300">{leader.name}</span>
                              <span className="bg-zinc-900 text-zinc-500 text-[9px] px-1.5 py-0.5 rounded font-bold">
                                +{crewCount - 1} CREW
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-center space-x-1.5 text-red-400/90 font-extrabold text-[10px]">
                              <AlertCircle className="w-3.5 h-3.5 animate-pulse" />
                              <span>[NO ASSIGNED LEADER]</span>
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          {unitAssets.length === 0 ? (
                            <span className="text-zinc-600 italic text-[10px]">NONE</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {unitAssets.map(a => (
                                <span key={a.id} className="bg-amber-950/20 text-amber-400 border border-amber-500/20 text-[9px] px-1.5 py-0.5 rounded font-black">
                                  [{a.id}]
                                </span>
                              ))}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          {unit.verified ? (
                            <span className="inline-flex items-center space-x-1 text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-lg text-[9px] font-black tracking-widest">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>ICS SIGNED</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center space-x-1 text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-lg text-[9px] font-black tracking-widest">
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              <span>PENDING RECONCILE</span>
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right space-x-1.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => {
                              setSelectedUnitId(unit.id);
                              setModalTab('reconciliation');
                            }}
                            className="bg-amber-500/10 hover:bg-amber-500 text-amber-400 hover:text-black border border-amber-500/20 font-black px-2.5 py-1 rounded-lg text-[10px] tracking-wider transition active:scale-95 inline-flex items-center space-x-1 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>MANAGE</span>
                          </button>
                          <button
                            onClick={() => {
                              setSelectedUnitId(unit.id);
                              setModalTab('ics204');
                            }}
                            className="bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 font-black px-2.5 py-1 rounded-lg text-[10px] tracking-wider transition active:scale-95 inline-flex items-center space-x-1 cursor-pointer"
                          >
                            <Printer className="w-3 h-3" />
                            <span>ICS-204</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* VIEW 2: DENSE DETAIL GRID (CARDS VIEW) */}
        {viewMode === 'grid' && (
          <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 min-h-0 custom-scroll">
            {filteredUnits.length === 0 ? (
              <div className="col-span-full py-12 text-center text-zinc-600 font-mono italic">
                NO TACTICAL UNITS DEPLOYED MATCHING CURRENT FILTERS
              </div>
            ) : (
              filteredUnits.map(unit => {
                const crewCount = unit.members.length;
                const unitAssets = resources.filter(a => (unit.assignedResourceIds || []).includes(a.id));
                const leader = responders.find(p => p.id === unit.leaderId);

                return (
                  <div 
                    key={unit.id} 
                    className="bg-zinc-950 border border-zinc-900 rounded-xl p-4.5 space-y-4 hover:border-amber-500/30 transition flex flex-col justify-between font-mono hover:shadow-lg hover:shadow-amber-500/5 cursor-pointer"
                    onClick={() => {
                      setSelectedUnitId(unit.id);
                      setModalTab('reconciliation');
                    }}
                  >
                    <div className="flex items-start justify-between border-b border-zinc-900 pb-2.5">
                      <div>
                        <span className="text-xs font-black text-amber-400 tracking-wider">[{unit.code}]</span>
                        <h3 className="font-extrabold text-zinc-100 text-sm mt-0.5 uppercase tracking-wide">{unit.name}</h3>
                        <span className="text-[8px] text-zinc-500 uppercase tracking-widest">{unit.unitClass}</span>
                      </div>
                      <span className={`text-[8px] px-2 py-0.5 rounded-md border uppercase font-black tracking-widest ${
                        unit.verified 
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                          : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                      }`}>
                        {unit.verified ? 'VERIFIED' : 'PENDING'}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-[10px] text-zinc-400">
                      <div className="flex items-center space-x-2">
                        <span>LEADER:</span>
                        <span className="text-zinc-200 font-black">{leader ? leader.name : 'UNASSIGNED'}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span>ROSTER HEADCOUNT:</span>
                        <span className="text-amber-400 font-black">{crewCount} ACTIVE MEMBERS</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span>ASSIGNED ASSETS:</span>
                        <span className="text-zinc-300 font-black">{unitAssets.map(a => a.id).join(', ') || 'NONE'}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span>FREQ:</span>
                        <span className="text-blue-400 font-black">{unit.radioFreq}</span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-zinc-900 flex items-center justify-between text-[10px] font-bold" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => handleToggleVerify(unit.id)}
                        className="text-emerald-400 hover:text-emerald-300 transition uppercase tracking-wider text-[9px] font-black cursor-pointer"
                      >
                        {unit.verified ? 'REVOKE SIGN-OFF' : 'QUICK SIGN-OFF'}
                      </button>
                      <button
                        onClick={() => {
                          setSelectedUnitId(unit.id);
                          setModalTab('reconciliation');
                        }}
                        className="bg-amber-500 hover:bg-amber-400 text-black text-[9px] font-black px-3 py-1.5 rounded-lg transition active:scale-95 uppercase tracking-wider cursor-pointer"
                      >
                        OPEN UNIT HUB
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

      </div>

      {/* ==========================================
          🎯 CENTER-SCREEN DETAILED MODAL HUB (ROSTER / SIGN-OFF / ICS-204)
          ========================================== */}
      {activeUnit && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 print:p-0 print:static print:bg-white">
          <div className="bg-zinc-950 border border-zinc-900 w-full max-w-5xl h-[88vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150 print:h-auto print:border-none print:shadow-none print:bg-white">
            
            {/* Modal Top Navigation Header */}
            <div className="bg-[#0b0c0f] border-b border-zinc-900 p-4 flex items-center justify-between print:hidden shrink-0">
              <div className="flex items-center space-x-3 font-mono">
                <div>
                  <h2 className="text-sm font-black text-white tracking-wider uppercase">{activeUnit.name}</h2>
                  <div className="flex items-center space-x-2 text-[10px] text-zinc-500">
                    <span className="text-amber-400 uppercase font-black">{activeUnit.unitClass}</span>
                    <span>•</span>
                    <span>ZONE: {activeUnit.workLocation}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-3 font-mono">
                <button
                  onClick={() => handleToggleVerify(activeUnit.id)}
                  className={`px-3 py-1.5 rounded-lg border text-[10px] font-black flex items-center space-x-1.5 transition active:scale-95 cursor-pointer ${
                    activeUnit.verified 
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                      : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{activeUnit.verified ? 'VERIFIED SIGN-OFF' : 'NEEDS RECONCILE'}</span>
                </button>
                <button
                  onClick={() => handleDisbandTeam(activeUnit.id)}
                  className="bg-red-500/10 hover:bg-red-500 border border-red-500/20 text-red-400 hover:text-black font-black p-1.5 rounded-lg transition active:scale-95 cursor-pointer"
                  title="Disband Tactical Unit"
                >
                  <Trash2 size={15} />
                </button>
                <button
                  onClick={() => setSelectedUnitId(null)}
                  className="p-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-lg transition active:scale-95 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Internal Navigation Tab Selectors */}
            <div className="bg-[#090a0d] border-b border-zinc-900 px-4 flex items-center space-x-2 text-xs md:text-sm font-mono shrink-0 print:hidden">
              <button
                onClick={() => setModalTab('reconciliation')}
                className={`py-3 px-4 border-b-2 font-black tracking-widest flex items-center space-x-2 transition ${
                  modalTab === 'reconciliation'
                    ? 'border-amber-500 text-amber-400 bg-zinc-950/30'
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>1. CREW & ASSETS</span>
              </button>
              <button
                onClick={() => setModalTab('verification')}
                className={`py-3 px-4 border-b-2 font-black tracking-widest flex items-center space-x-2 transition ${
                  modalTab === 'verification'
                    ? 'border-amber-500 text-amber-400 bg-zinc-950/30'
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>2. VERIFICATION</span>
              </button>
              <button
                onClick={() => setModalTab('ics204')}
                className={`py-3 px-4 border-b-2 font-black tracking-widest flex items-center space-x-2 transition ${
                  modalTab === 'ics204'
                    ? 'border-amber-500 text-amber-400 bg-zinc-950/30'
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>3. PRINT ICS-204</span>
              </button>
            </div>

            {/* Modal Tab Workspace */}
            <div className="flex-1 overflow-y-auto p-6 text-xs font-mono space-y-6 custom-scroll">

              {/* TAB 1: CREW & ASSETS ALLOCATION */}
              {modalTab === 'reconciliation' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                  
                  {/* Left Column: Assigned Unit Crew & Assets */}
                  <div className="space-y-4">
                    {/* Unit Crew Roster */}
                    <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-4.5 space-y-4">
                      <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
                        <span className="font-black text-amber-400 uppercase tracking-widest flex items-center space-x-2 text-[10px]">
                          <Users className="w-4 h-4 text-amber-400" />
                          <span>ROSTERED CREW ({responders.filter(p => p.teamId === activeUnit.id).length})</span>
                        </span>
                      </div>

                      <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1 custom-scroll">
                        {responders.filter(p => p.teamId === activeUnit.id).length === 0 ? (
                          <div className="text-center py-8 text-zinc-600 italic">
                            NO CREW PERSONNEL ASSIGNED TO THIS UNIT
                          </div>
                        ) : (
                          responders.filter(p => p.teamId === activeUnit.id).map(p => {
                            const isLeader = activeUnit.leaderId === p.id;
                            return (
                              <div key={p.id} className={`p-3 rounded-xl border flex items-center justify-between transition-colors ${
                                isLeader ? 'bg-amber-500/5 border-amber-500/20' : 'bg-zinc-900/50 border-zinc-900'
                              }`}>
                                <div className="leading-snug">
                                  <div className="flex items-center space-x-2">
                                    <span className="font-black text-white">{p.name}</span>
                                    {isLeader && (
                                      <span className="bg-amber-500 text-black text-[8px] font-black px-1.5 py-0.5 rounded">
                                        UNIT LEADER
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[9px] text-zinc-500 uppercase mt-0.5">{p.role} &bull; {p.agency}</div>
                                </div>

                                <div className="flex items-center space-x-2">
                                  {!isLeader && (
                                    <button
                                      onClick={() => handleSetUnitLeader(activeUnit.id, p.id)}
                                      className="px-2.5 py-1 bg-zinc-900 hover:bg-amber-500 hover:text-black border border-zinc-800 rounded-lg text-[9px] font-black uppercase transition active:scale-95 cursor-pointer"
                                    >
                                      MAKE LEADER
                                    </button>
                                  )}
                                  <button
                                    onClick={() => handleUnassignPersonnel(p.id)}
                                    className="p-1 text-zinc-500 hover:text-red-400 transition cursor-pointer"
                                    title="Unassign personnel"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {/* Dropdown Add Crew Member */}
                      {unassignedPersonnel.length > 0 && (
                        <div className="pt-2 border-t border-zinc-900">
                          <label className="block text-zinc-500 text-[8px] font-black uppercase mb-1.5">Add Member to Crew</label>
                          <CanvaSelect
                            value=""
                            onChange={(e) => {
                              if (e.target.value) {
                                handleAssignPersonnel(e.target.value, activeUnit.id);
                                e.target.value = "";
                              }
                            }}
                            className="text-xs md:text-sm font-bold"
                          >
                            <option value="">-- SELECT POOL MEMBER --</option>
                            {unassignedPersonnel.map(r => (
                              <option key={r.id} value={r.id}>
                                {r.name} - {r.role}
                              </option>
                            ))}
                          </CanvaSelect>
                        </div>
                      )}
                    </div>

                    {/* Unit Physical Assets */}
                    <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-4.5 space-y-4">
                      <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
                        <span className="font-black text-amber-400 uppercase tracking-widest flex items-center space-x-2 text-[10px]">
                          <Box className="w-4 h-4 text-amber-400" />
                          <span>ASSIGNED ASSETS ({(activeUnit.assignedResourceIds || []).length})</span>
                        </span>
                      </div>

                      <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1 custom-scroll">
                        {(!activeUnit.assignedResourceIds || activeUnit.assignedResourceIds.length === 0) ? (
                          <div className="text-center py-8 text-zinc-600 italic">
                            NO PHYSICAL ASSETS ASSIGNED TO THIS UNIT
                          </div>
                        ) : (
                          resources
                            .filter(a => (activeUnit.assignedResourceIds || []).includes(a.id))
                            .map(res => (
                              <div key={res.id} className="p-3 bg-zinc-900/50 border border-zinc-900 rounded-xl flex items-center justify-between">
                                <div className="flex items-start gap-2.5 min-w-0">
                                  <div className="mt-0.5 shrink-0">
                                    {getResourceIcon(res.kind, res.category)}
                                  </div>
                                  <div className="leading-tight">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-black text-amber-400">[{res.id}]</span>
                                      <span className="font-extrabold text-zinc-200 uppercase">{res.kind}</span>
                                      <span className="text-[8px] bg-zinc-800 text-zinc-500 px-1 py-0.2 rounded font-black">{res.typing}</span>
                                    </div>
                                    <p className="text-[8px] text-zinc-500 uppercase mt-0.5 truncate">
                                      Loc: {res.base_location}
                                    </p>
                                  </div>
                                </div>
                                <button
                                  onClick={() => handleRemoveAssetFromUnit(res.id, activeUnit.id)}
                                  className="p-1 text-zinc-500 hover:text-red-400 transition cursor-pointer shrink-0"
                                  title="Detach asset"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ))
                        )}
                      </div>

                      {/* Dropdown Add Asset */}
                      {resources.filter(r => r.status === 'AVAILABLE').length > 0 && (
                        <div className="pt-2 border-t border-zinc-900">
                          <label className="block text-zinc-500 text-[8px] font-black uppercase mb-1.5">Attach Physical Asset</label>
                          <CanvaSelect
                            value=""
                            onChange={(e) => {
                              if (e.target.value) {
                                handleAssignAssetToUnit(e.target.value, activeUnit.id);
                                e.target.value = "";
                              }
                            }}
                            className="text-xs md:text-sm font-bold"
                          >
                            <option value="">-- SELECT AVAILABLE ASSET --</option>
                            {resources
                              .filter(r => r.status === 'AVAILABLE')
                              .filter(r => {
                                if (activeUnit.unitClass === 'STRIKE TEAM' && activeUnit.assignedResourceIds && activeUnit.assignedResourceIds.length > 0) {
                                  const firstId = activeUnit.assignedResourceIds[0];
                                  const existing = resources.find(x => x.id === firstId);
                                  if (existing) {
                                    return r.kind === existing.kind && r.typing === existing.typing;
                                  }
                                }
                                return true;
                              })
                              .map(r => (
                                <option key={r.id} value={r.id}>
                                  [{r.id}] {r.kind} ({r.typing})
                                </option>
                              ))}
                          </CanvaSelect>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Column: General Unassigned Pool Directory */}
                  <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-4.5 space-y-4">
                    <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
                      <span className="font-black text-emerald-400 uppercase tracking-widest flex items-center space-x-2 text-[10px]">
                        <UserPlus className="w-4 h-4 text-emerald-400" />
                        <span>AVAILABLE UNASSIGNED POOL ({unassignedPersonnel.length})</span>
                      </span>
                    </div>

                    <div className="space-y-2 max-h-[490px] overflow-y-auto pr-1 custom-scroll">
                      {unassignedPersonnel.length === 0 ? (
                        <div className="text-center py-12 text-zinc-600 italic">
                          ALL PERSONNEL ARE ASSIGNED TO OPERATIONAL ROSTERS
                        </div>
                      ) : (
                        unassignedPersonnel.map(p => (
                          <div key={p.id} className="p-3 bg-zinc-900/40 border border-zinc-900 rounded-xl flex items-center justify-between hover:border-emerald-500/20 transition duration-150">
                            <div className="leading-snug min-w-0 pr-2">
                              <div className="flex items-center space-x-2">
                                <span className="font-black text-amber-500">[{p.callsign}]</span>
                                <span className="font-bold text-zinc-100 truncate">{p.name}</span>
                              </div>
                              <div className="text-[9px] text-zinc-500 uppercase mt-0.5">{p.role} &bull; {p.agency}</div>
                            </div>
                            <button
                              onClick={() => handleAssignPersonnel(p.id, activeUnit.id)}
                              className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500 hover:text-black text-emerald-400 font-black border border-emerald-500/20 rounded-lg text-[9px] uppercase tracking-wider transition active:scale-95 cursor-pointer shrink-0"
                            >
                              + ROSTER
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                </div>
              )}

              {/* TAB 2: VERIFICATION & AUDIT CHECKLIST */}
              {modalTab === 'verification' && (
                <div className="space-y-6 font-mono">
                  <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-5 space-y-4">
                    <h3 className="font-black text-amber-400 uppercase tracking-widest border-b border-zinc-900 pb-2.5 text-[10px]">
                      NIMS SAFETY & OPERATIONAL VERIFICATION CHECKLIST
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <label className="flex items-start space-x-3 p-3 bg-zinc-900/50 rounded-xl border border-zinc-900 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={activeUnit.checks.radio}
                          onChange={(e) => {
                            const val = e.target.checked;
                            const updated = teams.map(u => u.id === activeUnit.id ? { ...u, checks: { ...u.checks, radio: val } } : u);
                            updateTeamsInCache(updated);
                          }}
                          className="rounded border-zinc-800 text-amber-500 focus:ring-0 cursor-pointer mt-0.5"
                        />
                        <div className="leading-tight">
                          <div className="font-bold text-zinc-200">1. Tactical Radio Comm Established</div>
                          <div className="text-[9px] text-zinc-500 uppercase mt-0.5">Freq: {activeUnit.radioFreq} checked & open.</div>
                        </div>
                      </label>

                      <label className="flex items-start space-x-3 p-3 bg-zinc-900/50 rounded-xl border border-zinc-900 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={activeUnit.checks.leader}
                          onChange={(e) => {
                            const val = e.target.checked;
                            const updated = teams.map(u => u.id === activeUnit.id ? { ...u, checks: { ...u.checks, leader: val } } : u);
                            updateTeamsInCache(updated);
                          }}
                          className="rounded border-zinc-800 text-amber-500 focus:ring-0 cursor-pointer mt-0.5"
                        />
                        <div className="leading-tight">
                          <div className="font-bold text-zinc-200">2. Designated Unit Leader Check</div>
                          <div className="text-[9px] text-zinc-500 uppercase mt-0.5">Line command and span of control satisfied.</div>
                        </div>
                      </label>

                      <label className="flex items-start space-x-3 p-3 bg-zinc-900/50 rounded-xl border border-zinc-900 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={activeUnit.checks.safety}
                          onChange={(e) => {
                            const val = e.target.checked;
                            const updated = teams.map(u => u.id === activeUnit.id ? { ...u, checks: { ...u.checks, safety: val } } : u);
                            updateTeamsInCache(updated);
                          }}
                          className="rounded border-zinc-800 text-amber-500 focus:ring-0 cursor-pointer mt-0.5"
                        />
                        <div className="leading-tight">
                          <div className="font-bold text-zinc-200">3. Operational Briefing Completed</div>
                          <div className="text-[9px] text-zinc-500 uppercase mt-0.5">Crew briefed on boundaries and incident actions.</div>
                        </div>
                      </label>

                      <label className="flex items-start space-x-3 p-3 bg-zinc-900/50 rounded-xl border border-zinc-900 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={activeUnit.checks.assets}
                          onChange={(e) => {
                            const val = e.target.checked;
                            const updated = teams.map(u => u.id === activeUnit.id ? { ...u, checks: { ...u.checks, assets: val } } : u);
                            updateTeamsInCache(updated);
                          }}
                          className="rounded border-zinc-800 text-amber-500 focus:ring-0 cursor-pointer mt-0.5"
                        />
                        <div className="leading-tight">
                          <div className="font-bold text-zinc-200">4. Physical Assets Audited</div>
                          <div className="text-[9px] text-zinc-500 uppercase mt-0.5">Assigned logistics & equipment verified on roster.</div>
                        </div>
                      </label>
                    </div>

                    <div className="pt-3 border-t border-zinc-900 flex justify-end">
                      <button
                        onClick={() => handleToggleVerify(activeUnit.id)}
                        className={`px-4 py-2 rounded-lg font-black text-[10px] uppercase tracking-wider transition active:scale-95 cursor-pointer ${
                          activeUnit.verified 
                            ? 'bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500 hover:text-black' 
                            : 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-lg shadow-emerald-500/10'
                        }`}
                      >
                        {activeUnit.verified ? 'REVOKE SIGN-OFF' : 'VERIFY & REGISTER SIGN-OFF'}
                      </button>
                    </div>
                  </div>

                  <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-5 space-y-3">
                    <h3 className="font-black text-zinc-300 uppercase tracking-widest text-[9px]">COMPLIANCE SIGN-OFF LEDGER</h3>
                    <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1 custom-scroll">
                      {activeUnit.verificationLog.length === 0 ? (
                        <div className="text-zinc-600 italic py-2 text-[10px]">NO IMMUTABLE SIGN-OFFS RECORDED FOR THE CURRENT PERIOD.</div>
                      ) : (
                        activeUnit.verificationLog.map((log, idx) => (
                          <div key={idx} className="p-3 bg-zinc-900/40 rounded-lg border border-zinc-900 flex items-center justify-between text-[10px]">
                            <div>
                              <span className="text-amber-400 font-extrabold">{log.user}:</span> {log.note}
                            </div>
                            <span className="text-zinc-500 text-[9px] shrink-0 font-bold ml-2">{log.timestamp}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: DYNAMIC HARDCOPY REPLICA: OFFICIAL ICS FORM 204 */}
              {modalTab === 'ics204' && (
                <div className="space-y-4">
                  {/* Action Bar Above ICS-204 */}
                  <div className="flex items-center justify-between bg-zinc-950 p-3 rounded-lg border border-zinc-900 print:hidden font-mono">
                    <span className="text-amber-400 font-black uppercase tracking-widest text-[10px]">ICS-204 HARDCOPY GENERATOR</span>
                    <button
                      onClick={() => window.print()}
                      className="bg-amber-500 hover:bg-amber-400 text-black px-4 py-2 rounded-lg font-black flex items-center space-x-2 uppercase tracking-wider text-[10px] transition active:scale-95 shadow cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                      <span>PRINT ICS-204 FORM</span>
                    </button>
                  </div>

                  {/* HARDCOPY REPLICA CONTAINER */}
                  <style dangerouslySetInnerHTML={{ __html: `
                    @media print {
                      body * {
                        visibility: hidden !important;
                      }
                      #print-ics-204-form, #print-ics-204-form * {
                        visibility: visible !important;
                      }
                      #print-ics-204-form {
                        position: absolute !important;
                        left: 0 !important;
                        top: 0 !important;
                        width: 100% !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        border: none !important;
                      }
                    }
                  `}} />
                  <div id="print-ics-204-form" className="bg-white text-black p-8 rounded-lg shadow-2xl font-sans max-w-4xl mx-auto border-2 border-black print:shadow-none print:max-w-none print:p-0">
                    
                    <div className="border-b-2 border-black pb-2 mb-4 flex justify-between items-center">
                      <div>
                        <h1 className="text-xl font-black uppercase tracking-tight font-sans">DIVISION / GROUP ASSIGNMENT LIST (ICS 204)</h1>
                        <p className="text-[10px] font-sans font-bold uppercase text-neutral-700 leading-none mt-0.5">INCIDENT COMMAND SYSTEM &bull; NIMS COMPLIANT HARDCOPY LAYOUT</p>
                      </div>
                      <div className="text-right text-[10px] border-l-2 border-black pl-3 font-mono">
                        <div><strong>CONTROL NO:</strong> CASC-{activeUnit.code}</div>
                        <div><strong>VERIFIED RSL:</strong> {activeUnit.verified ? 'YES' : 'PENDING'}</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 border-2 border-black text-[10px] font-sans mb-4">
                      <div className="p-2 border-r border-b border-black">
                        <strong>1. INCIDENT NAME:</strong><br />
                        <span className="text-xs font-black uppercase">CASCADIA SUBDUCTION ZONE EARTHQUAKE</span>
                      </div>
                      <div className="p-2 border-b border-black">
                        <strong>2. OPERATIONAL PERIOD:</strong><br />
                        <span className="font-bold">{activeUnit.operationalPeriod}</span>
                      </div>
                      <div className="p-2 border-r border-black">
                        <strong>3. DIVISION / GROUP / TACTICAL UNIT:</strong><br />
                        <span className="text-sm font-black uppercase">[{activeUnit.code}] {activeUnit.name}</span>
                      </div>
                      <div className="p-2">
                        <strong>4. STRUCTURAL CLASS / TYPE:</strong><br />
                        <span className="font-bold uppercase">{activeUnit.unitClass}</span>
                      </div>
                    </div>

                    <div className="border-2 border-black mb-4">
                      <div className="bg-neutral-100 border-b border-black p-1.5 text-[10px] font-bold font-sans uppercase">
                        5. ASSIGNED RESOURCES & ROSTERED CREW
                      </div>
                      <table className="w-full text-[10px] font-sans text-left border-collapse">
                        <thead>
                          <tr className="border-b border-black bg-neutral-50 font-bold">
                            <th className="p-2 border-r border-black w-1/4">ROLE / ICS POSITION</th>
                            <th className="p-2 border-r border-black w-1/4">NAME</th>
                            <th className="p-2 border-r border-black w-1/4">AGENCY</th>
                            <th className="p-2">SPECIALIST / ESF CODES</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black">
                          {responders.filter(p => p.teamId === activeUnit.id).length === 0 ? (
                            <tr>
                              <td colSpan={4} className="p-4 text-center text-neutral-500 italic">
                                NO ACTIVE RESPONDERS ASSIGNED TO THE ROSTER
                              </td>
                            </tr>
                          ) : (
                            responders.filter(p => p.teamId === activeUnit.id).map((p, idx) => (
                              <tr key={idx} className="divide-x divide-black">
                                <td className="p-2 font-bold uppercase">
                                  {activeUnit.leaderId === p.id ? 'UNIT LEADER' : 'CREW MEMBER'}
                                </td>
                                <td className="p-2 uppercase">{p.name}</td>
                                <td className="p-2 uppercase">{p.agency}</td>
                                <td className="p-2 uppercase">{(p as any).skills ? (p as any).skills.join(', ') : 'BLS, RESCUE'}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Assigned physical equipment assets under ICS 204 */}
                    <div className="border-2 border-black mb-4">
                      <div className="bg-neutral-100 border-b border-black p-1.5 text-[10px] font-bold font-sans uppercase">
                        6. ASSIGNED LOGISTICS & EQUIPMENT ASSETS
                      </div>
                      <table className="w-full text-[10px] font-sans text-left border-collapse">
                        <thead>
                          <tr className="border-b border-black bg-neutral-50 font-bold">
                            <th className="p-2 border-r border-black w-1/3">RESOURCE ID / TAG</th>
                            <th className="p-2 border-r border-black w-1/3">FUNCTIONAL KIND</th>
                            <th className="p-2">NIMS TYPING</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black">
                          {resources.filter(a => (activeUnit.assignedResourceIds || []).includes(a.id)).length === 0 ? (
                            <tr>
                              <td colSpan={3} className="p-3 text-center text-neutral-500 italic">
                                NO LOGISTICAL / EQUIPMENT ASSETS ASSIGNED TO THE UNIT
                              </td>
                            </tr>
                          ) : (
                            resources.filter(a => (activeUnit.assignedResourceIds || []).includes(a.id)).map((a, idx) => (
                              <tr key={idx} className="divide-x divide-black">
                                <td className="p-2 font-mono font-bold">[{a.id}]</td>
                                <td className="p-2 uppercase">{a.kind}</td>
                                <td className="p-2 font-bold uppercase">{a.typing}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="grid grid-cols-1 border-2 border-black text-[10px] font-sans mb-4">
                      <div className="p-2 border-b border-black">
                        <strong>7. OPERATIONAL WORK LOCATION:</strong><br />
                        <span className="text-xs font-bold uppercase">{activeUnit.workLocation}</span>
                      </div>
                      <div>
                        <div className="bg-neutral-100 border-b border-black p-1.5 font-bold uppercase">
                          8. COMMUNICATIONS (RADIO AND/OR PHONE) MATRIX
                        </div>
                        <table className="w-full text-[10px] font-sans text-left border-collapse">
                          <thead>
                            <tr className="border-b border-black bg-neutral-50 font-bold">
                              <th className="p-1.5 border-r border-black w-1/4">SYSTEM / CACHE</th>
                              <th className="p-1.5 border-r border-black w-1/6">CHANNEL</th>
                              <th className="p-1.5 border-r border-black w-1/4">FUNCTION</th>
                              <th className="p-1.5 border-r border-black w-1/5">FREQUENCY</th>
                              <th className="p-1.5">REMARKS</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-black">
                            <tr className="divide-x divide-black">
                              <td className="p-1.5 font-bold">LMR CASCADIA</td>
                              <td className="p-1.5">TAC 4</td>
                              <td className="p-1.5">TACTICAL TEAM COMM</td>
                              <td className="p-1.5 font-mono font-bold">{activeUnit.radioFreq}</td>
                              <td className="p-1.5">PRIMARY COMMAND CHANNEL</td>
                            </tr>
                            <tr className="divide-x divide-black">
                              <td className="p-1.5 font-bold">LMR CASCADIA</td>
                              <td className="p-1.5">GUARD 1</td>
                              <td className="p-1.5">SAFETY & CALLOUT</td>
                              <td className="p-1.5 font-mono">156.050 MHz</td>
                              <td className="p-1.5">SECONDARY / EMERGENCY</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="border-2 border-black p-3 mb-6 text-[10px] font-sans">
                      <strong>9. SPECIAL INSTRUCTIONS / SPECIFIC ACTIONS:</strong>
                      <p className="mt-1 bg-neutral-50 p-2 border border-neutral-300 leading-relaxed uppercase">
                        {activeUnit.specialInstructions}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-[9px] font-sans border-t-2 border-black pt-4 uppercase">
                      <div>
                        <strong>PREPARED BY (RESOURCE UNIT LEADER):</strong><br />
                        <span className="text-xs font-bold font-mono">WATCH STAFF COMMAND UNIT</span>
                      </div>
                      <div>
                        <strong>APPROVED BY (OPERATIONS SECTION CHIEF):</strong><br />
                        <span className="text-xs font-bold underline">
                          {activeUnit.verified ? 'DIGITALLY VERIFIED SIGN-OFF' : '[PENDING FINAL FIELD SIGN-OFF]'}
                        </span>
                      </div>
                    </div>

                  </div>
                </div>
              )}

            </div>

          </div>
        </div>
      )}

      {/* ==========================================
          📂 ASSEMBLE NEW UNIT MODAL (DRAWER FORM)
          ========================================== */}
      {isAssemblyOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-900 w-full max-w-lg rounded-2xl p-6 space-y-4 text-xs font-mono animate-in zoom-in-95 duration-150">
            
            <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
              <span className="font-black text-amber-400 text-[11px] tracking-widest uppercase flex items-center gap-2">
                <Plus size={14} className="stroke-[3]" />
                <span>ASSEMBLE NEW TACTICAL UNIT</span>
              </span>
              <button onClick={() => setIsAssemblyOpen(false)} className="text-zinc-500 hover:text-white transition cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssembleUnit} className="space-y-4">
              <div>
                <label className="block text-zinc-500 text-[9px] font-black uppercase mb-1">UNIT / TEAM NAME</label>
                <input
                  type="text"
                  value={newUnitName}
                  onChange={(e) => setNewUnitName(e.target.value)}
                  placeholder="E.G. STRIKE TEAM ECHO"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-amber-500 text-[11px] uppercase font-bold"
                  required
                />
              </div>

              <div>
                <label className="block text-zinc-500 text-[9px] font-black uppercase mb-1">STRUCTURAL CLASS / TYPE</label>
                <select
                  value={newUnitClass}
                  onChange={(e) => setNewUnitClass(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-amber-300 focus:outline-none focus:border-amber-500 text-[11px] font-bold"
                >
                  {ICS_UNIT_CLASSES.map((group, idx) => (
                    <optgroup key={idx} label={group.category} className="bg-zinc-950 text-zinc-600 uppercase text-[9px] font-black">
                      {group.options.map(opt => (
                        <option key={opt.value} value={opt.value} className="bg-zinc-950 text-zinc-200">
                          {opt.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between text-[9px] font-black uppercase text-zinc-500 mb-1 border-b border-zinc-900/60 pb-1">
                  <span>Allocate Initial Assets</span>
                  {selectedAssetIds.length > 0 && <span className="text-amber-400">{selectedAssetIds.length} SELECTED</span>}
                </div>
                
                {resources.filter(r => r.status === 'AVAILABLE').length === 0 ? (
                  <div className="text-zinc-600 italic py-3 text-center bg-zinc-900/10 rounded-xl border border-dashed border-zinc-900 text-[10px]">
                    NO PHYSICAL ASSETS CURRENTLY AVAILABLE IN REGISTRY
                  </div>
                ) : (
                  <div className="max-h-[140px] overflow-y-auto border border-zinc-900 bg-zinc-900/20 rounded-xl p-2 space-y-1.5 custom-scroll text-[10px]">
                    {resources.filter(r => r.status === 'AVAILABLE').map(res => {
                      let disabled = false;
                      let reason = "";

                      if (newUnitClass === 'STRIKE TEAM' && selectedAssetIds.length > 0) {
                        const first = resources.find(x => x.id === selectedAssetIds[0]);
                        if (first && (first.kind !== res.kind || first.typing !== res.typing)) {
                          disabled = true;
                          reason = `STRIKE TEAM TYPE VIOLATION: NOT A [${first.kind}] [${first.typing}]`;
                        }
                      }

                      return (
                        <label 
                          key={res.id} 
                          className={`flex items-start gap-2 p-1.5 rounded-lg hover:bg-zinc-900/40 transition-colors select-none cursor-pointer ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                        >
                          <input
                            type="checkbox"
                            disabled={disabled}
                            checked={selectedAssetIds.includes(res.id)}
                            onChange={() => {
                              setSelectedAssetIds(prev => 
                                prev.includes(res.id) ? prev.filter(x => x !== res.id) : [...prev, res.id]
                              );
                            }}
                            className="accent-amber-500 w-3.5 h-3.5 mt-0.5 rounded cursor-pointer"
                          />
                          <div className="leading-tight">
                            <span className="font-extrabold text-zinc-300">[{res.id}]</span>{' '}
                            <span className="text-zinc-400">{res.kind} ({res.typing})</span>
                            {reason && <span className="block text-[8px] text-red-400 font-black mt-0.5">{reason}</span>}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full bg-amber-500 hover:bg-amber-400 text-black font-black py-2.5 rounded-lg uppercase tracking-widest transition active:scale-95 text-[10px] cursor-pointer shadow-lg shadow-amber-500/5"
                >
                  ASSEMBLE & DEPLOY UNIT
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default TacticalTeams;
