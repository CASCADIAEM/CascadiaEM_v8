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
  AlertTriangle,
  Edit3,
  LayoutList,
  LayoutGrid,
  ShieldCheck,
  UserCheck,
  Clock,
  Flame,
  Wrench,
  Building2,
  Compass,
  Info,
} from 'lucide-react';
import { dataBus } from '../services/DataBus';
import { HelpTip } from '../components/ui/HelpTip';
import type { ICSResource } from './ResourcesManager';
import { INITIAL_CONTACTS } from './ContactManager';
import {
  deduplicateActiveUnits,
  deduplicateById,
  findDuplicateUnitConflict,
  generateUniqueUnitCode,
  getAdditionalCrewCount,
  getUnitStatusMeta,
  UNIT_STATUS_OPTIONS,
  validateStrikeTeamAssetAddition,
  type OperationalUnit,
  type ResponderRecord,
  type UnitStatusTone,
} from './teams/teamsDirectoryModel';

// Low-Code NIMS Class Categories for assembly list
const ICS_UNIT_CLASSES = [
  {
    category: 'MICRO / SUB-UNIT LEVEL',
    options: [
      {
        value: 'SINGLE RESOURCE',
        label: 'Single Resource (Individual Assignment)',
        desc: '1 person with assigned role',
      },
      {
        value: 'SQUAD / CREW',
        label: 'Squad / Crew (2–5 Personnel)',
        desc: 'Small field operations crew',
      },
    ],
  },
  {
    category: 'STANDARD FIELD TEAMS',
    options: [
      {
        value: 'STRIKE TEAM',
        label: 'Strike Team (Same Kind & Type)',
        desc: 'Homogeneous NIMS kind & typing resources',
      },
      {
        value: 'TASK FORCE',
        label: 'Task Force (Mixed Discipline)',
        desc: 'Combination of mixed disciplines',
      },
    ],
  },
  {
    category: 'OPERATIONAL & FUNCTIONAL UNITS',
    options: [
      {
        value: 'FUNCTIONAL GROUP',
        label: 'Functional Group (Specific Operation)',
        desc: 'Organized by operational function',
      },
      {
        value: 'GEOGRAPHIC DIVISION',
        label: 'Geographic Division / Sector',
        desc: 'Organized by boundary zone',
      },
      {
        value: 'SUPPORT UNIT',
        label: 'Support Unit (Logistics / Admin)',
        desc: 'Logistical or administrative support',
      },
    ],
  },
  {
    category: 'COMMAND & SUPERVISORY ELEMENTS',
    options: [
      {
        value: 'COMMAND ELEMENT',
        label: 'Command Element / Staff Unit',
        desc: 'Direct support to Incident Command',
      },
      {
        value: 'STAGING POOL',
        label: 'Staging / Standby Resource Pool',
        desc: 'Grouped personnel awaiting assignment',
      },
    ],
  },
];

const getResourceIcon = (kind: string, category: string) => {
  const k = kind.toLowerCase();
  const c = category.toLowerCase();
  if (k.includes('medic') || k.includes('ambulance') || k.includes('health') || k.includes('rescue')) {
    return <Activity className="text-red-400 shrink-0" size={14} aria-hidden="true" />;
  }
  if (k.includes('fire') || k.includes('tender') || k.includes('engine') || k.includes('hazmat')) {
    return <Flame className="text-orange-400 shrink-0" size={14} aria-hidden="true" />;
  }
  if (k.includes('police') || k.includes('security') || k.includes('sheriff') || k.includes('patrol')) {
    return <Shield className="text-sky-400 shrink-0" size={14} aria-hidden="true" />;
  }
  if (c === 'facility' || k.includes('station') || k.includes('base') || k.includes('shelter')) {
    return <Building2 className="text-emerald-400 shrink-0" size={14} aria-hidden="true" />;
  }
  if (k.includes('truck') || k.includes('vehicle')) {
    return <Truck className="text-[#FBBF24] shrink-0" size={14} aria-hidden="true" />;
  }
  return <Wrench className="text-slate-300 shrink-0" size={14} aria-hidden="true" />;
};

const renderStatusIcon = (tone: UnitStatusTone) => {
  if (tone === 'active') return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  if (tone === 'assigned') return <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  if (tone === 'unavailable') return <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  return <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
};

const getStatusClassName = (tone: UnitStatusTone): string => {
  if (tone === 'active') return 'cem-teams-status cem-teams-status--active';
  if (tone === 'assigned') return 'cem-teams-status cem-teams-status--assigned';
  if (tone === 'unavailable') return 'cem-teams-status cem-teams-status--unavailable';
  return 'cem-teams-status cem-teams-status--staging';
};

interface FeedbackBanner {
  tone: 'info' | 'warning' | 'error';
  message: string;
}

// ==========================================
// EXPORTED MAIN TEAMS MANAGER MODULE
// ==========================================
export const TacticalTeams: React.FC = () => {
  // Unified Reactive System States
  const [responders, setResponders] = useState<ResponderRecord[]>([]);
  const [teams, setTeams] = useState<OperationalUnit[]>([]);
  const [collapsedDuplicateCount, setCollapsedDuplicateCount] = useState(0);
  const [resources, setResources] = useState<ICSResource[]>([]);

  // Presentation View Settings
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [modalTab, setModalTab] = useState<'reconciliation' | 'verification' | 'ics204'>('reconciliation');
  const [isAssemblyOpen, setIsAssemblyOpen] = useState(false);

  // Inline Accessible Feedback & Non-Blocking Confirmation (zero native browser popups)
  const [directoryFeedback, setDirectoryFeedback] = useState<FeedbackBanner | null>(null);
  const [modalFeedback, setModalFeedback] = useState<FeedbackBanner | null>(null);
  const [assemblyFeedback, setAssemblyFeedback] = useState<FeedbackBanner | null>(null);
  const [confirmDisbandUnitId, setConfirmDisbandUnitId] = useState<string | null>(null);

  // Search & Filtration
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedRowIds, setSelectedRowIds] = useState<string[]>([]);

  // Assemble Form Fields
  const [newUnitName, setNewUnitName] = useState('');
  const [newUnitClass, setNewUnitClass] = useState('STRIKE TEAM');
  const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>([]);

  // Sync state cleanly with central PubSub DataBus (with deterministic deduplication)
  const syncFromCache = () => {
    // 1. Synchronize Responders (contacts_list)
    let cachedContacts = dataBus.getCache<any[]>('contacts_list');
    if (!cachedContacts || cachedContacts.length === 0) {
      cachedContacts = INITIAL_CONTACTS;
    }
    const mappedResponders: ResponderRecord[] = cachedContacts.map((c) => ({
      id: String(c.id),
      name: (c.name || '').toUpperCase(),
      callsign: (c.professionalProfile?.callSign || `CON-${c.id}`).toUpperCase(),
      role: (c.role || 'FIELD OPS').toUpperCase(),
      agency: (c.professionalProfile?.titleRank || 'CASCADIA EM').toUpperCase(),
      status: c.status === 'INACTIVE' ? 'DEMOBILIZED' : c.status || 'STANDBY',
      teamId: c.teamId || null,
      skills: c.professionalProfile?.esf ? [c.professionalProfile.esf] : ['BLS', 'First Aid'],
    }));
    setResponders(deduplicateById(mappedResponders.filter((r) => r.status !== 'DEMOBILIZED')));

    // 2. Synchronize Operational Units (tactical_units cache key preserved for DataBus compatibility)
    const cachedUnits = dataBus.getCache<any[]>('tactical_units') || [];
    const deduped = deduplicateActiveUnits(cachedUnits);
    setTeams(deduped.units);
    setCollapsedDuplicateCount(deduped.duplicateCount);

    // 3. Synchronize Physical Resources (ics_resources)
    const cachedResources = dataBus.getCache<ICSResource[]>('ics_resources') || [];
    setResources(deduplicateById(cachedResources));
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
  const updateContactsInCache = (updatedResponders: ResponderRecord[]) => {
    const cachedContacts = dataBus.getCache<any[]>('contacts_list') || [];
    const newContacts = cachedContacts.map((c) => {
      const match = updatedResponders.find((r) => r.id === String(c.id));
      if (match) {
        return {
          ...c,
          teamId: match.teamId,
          status: match.status === 'DEMOBILIZED' ? 'INACTIVE' : match.status,
        };
      }
      return c;
    });
    dataBus.setCache('contacts_list', newContacts);
    dataBus.broadcast({
      type: 'SYSTEM',
      origin: 'TEAMS_MANAGER_ENGINE',
      payload: { entity: 'contacts_list', action: 'update' },
      severity: 'low',
    });
  };

  const updateResourcesInCache = (updatedResources: ICSResource[]) => {
    dataBus.setCache('ics_resources', updatedResources);
    dataBus.broadcast({
      type: 'SYSTEM',
      origin: 'TEAMS_MANAGER_ENGINE',
      payload: { entity: 'ics_resources', action: 'update' },
      severity: 'low',
    });
  };

  const updateTeamsInCache = (updatedUnits: OperationalUnit[]) => {
    dataBus.setCache('tactical_units', updatedUnits);
    dataBus.broadcast({
      type: 'SYSTEM',
      origin: 'TEAMS_MANAGER_ENGINE',
      payload: { entity: 'tactical_units', action: 'update' },
      severity: 'low',
    });
  };

  const logToLedger = (title: string, severity: 'low' | 'medium' | 'high', notes: string) => {
    dataBus.broadcast({
      type: 'SYSTEM',
      origin: 'TEAMS_MANAGER_ENGINE',
      severity,
      payload: { message: `${title}: ${notes}` },
    });
  };

  // Memoized lists and filters
  const filteredUnits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return teams.filter((u) => {
      const leader = responders.find((p) => p.id === u.leaderId);
      const matchesSearch =
        !q ||
        u.code.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        u.unitClass.toLowerCase().includes(q) ||
        (leader ? leader.name.toLowerCase().includes(q) || leader.callsign.toLowerCase().includes(q) : false);
      const matchesClass = classFilter === 'ALL' || u.unitClass === classFilter;
      const matchesStatus = statusFilter === 'ALL' || u.status === statusFilter;
      return matchesSearch && matchesClass && matchesStatus;
    });
  }, [teams, responders, searchQuery, classFilter, statusFilter]);

  const unassignedPersonnel = useMemo(() => {
    return responders.filter((p) => !p.teamId || p.teamId === 'UNASSIGNED');
  }, [responders]);

  const activeUnit = useMemo(() => {
    return teams.find((u) => u.id === selectedUnitId) || null;
  }, [teams, selectedUnitId]);

  // Operational Actions & handlers
  const handleAssembleUnit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newUnitName.trim();
    if (!trimmedName) return;

    const existingConflict = findDuplicateUnitConflict(teams, trimmedName, newUnitClass);
    if (existingConflict) {
      setAssemblyFeedback({
        tone: 'warning',
        message: `An active ${existingConflict.unitClass} named "${existingConflict.name}" ([${existingConflict.code}]) already exists. Choose a distinct unit name or open the existing unit to edit its roster.`,
      });
      return;
    }

    const code = generateUniqueUnitCode(
      newUnitClass,
      teams.map((t) => t.code)
    );
    const unitId = `TEAM-${Date.now()}`;

    const newUnit: OperationalUnit = {
      id: unitId,
      code,
      name: trimmedName.toUpperCase(),
      unitClass: newUnitClass,
      status: 'STAGING AREA POOL',
      leaderId: null,
      radioFreq: '154.280 MHz (Ops Channel 4)',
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
      createdAt: new Date().toISOString(),
    };

    if (selectedAssetIds.length > 0) {
      const updatedRes = resources.map((a) =>
        selectedAssetIds.includes(a.id)
          ? { ...a, status: 'ASSIGNED' as const, status_updated_at: new Date().toISOString() }
          : a
      );
      updateResourcesInCache(updatedRes);
    }

    const updatedTeams = [...teams, newUnit];
    updateTeamsInCache(updatedTeams);

    logToLedger(
      '[UNIT ASSEMBLED]',
      'medium',
      `Assembled Operational Unit [${newUnit.name}] (${newUnit.unitClass}) code [${code}] with assigned assets: ${selectedAssetIds.join(', ') || 'NONE'}.`
    );

    setNewUnitName('');
    setSelectedAssetIds([]);
    setAssemblyFeedback(null);
    setIsAssemblyOpen(false);
    setDirectoryFeedback({
      tone: 'info',
      message: `Assembled unit [${code}] ${newUnit.name} in Staging Area Pool.`,
    });
  };

  const handleStatusChange = (unitId: string, newStatus: string) => {
    const updated = teams.map((u) => {
      if (u.id === unitId) {
        const targetId = newStatus === 'DEPLOYED' || newStatus === 'ON SCENE' ? 'field_ops' : 'staging';
        return { ...u, status: newStatus, targetId };
      }
      return u;
    });
    updateTeamsInCache(updated);
  };

  const handleToggleVerify = (unitId: string) => {
    const updated = teams.map((u) => {
      if (u.id === unitId) {
        const nextState = !u.verified;
        const newLog = [...u.verificationLog];
        if (nextState) {
          newLog.unshift({
            timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
            user: 'Watch Commander',
            note: 'Manual NIMS compliance check and unit sign-off verified.',
          });
        }
        return {
          ...u,
          verified: nextState,
          verificationLog: newLog,
          checks: { radio: true, safety: true, assets: true, leader: !!u.leaderId },
        };
      }
      return u;
    });
    updateTeamsInCache(updated);
  };

  const handleAssignPersonnel = (personId: string, unitId: string) => {
    const updatedResponders = responders.map((r) => (r.id === personId ? { ...r, teamId: unitId } : r));

    const updatedTeams = teams.map((u) => {
      if (u.id === unitId) {
        const members = u.members.includes(personId) ? u.members : [...u.members, personId];
        return {
          ...u,
          members,
          checks: { ...u.checks, leader: u.leaderId ? true : members.length > 0 },
        };
      }
      if (u.members.includes(personId)) {
        return {
          ...u,
          members: u.members.filter((id) => id !== personId),
          leaderId: u.leaderId === personId ? null : u.leaderId,
        };
      }
      return u;
    });

    updateTeamsInCache(updatedTeams);
    updateContactsInCache(updatedResponders);
  };

  const handleUnassignPersonnel = (personId: string) => {
    const updatedResponders = responders.map((r) => (r.id === personId ? { ...r, teamId: null } : r));

    const updatedTeams = teams.map((u) => {
      if (u.members.includes(personId)) {
        const nextMembers = u.members.filter((id) => id !== personId);
        const nextLeader = u.leaderId === personId ? null : u.leaderId;
        return {
          ...u,
          members: nextMembers,
          leaderId: nextLeader,
          checks: { ...u.checks, leader: !!nextLeader },
        };
      }
      return u;
    });

    updateTeamsInCache(updatedTeams);
    updateContactsInCache(updatedResponders);
  };

  const handleSetUnitLeader = (unitId: string, personId: string) => {
    const updatedTeams = teams.map((u) =>
      u.id === unitId
        ? {
            ...u,
            leaderId: personId,
            checks: { ...u.checks, leader: !!personId },
          }
        : u
    );
    updateTeamsInCache(updatedTeams);
  };

  const handleAssignAssetToUnit = (assetId: string, unitId: string) => {
    const asset = resources.find((r) => r.id === assetId);
    const unit = teams.find((t) => t.id === unitId);
    if (!asset || !unit) return;

    const violation = validateStrikeTeamAssetAddition(unit, asset, resources);
    if (violation) {
      setModalFeedback({ tone: 'error', message: violation });
      return;
    }

    setModalFeedback(null);

    const updatedTeams = teams.map((t) => {
      if (t.id === unitId) {
        const current = t.assignedResourceIds || [];
        if (!current.includes(assetId)) {
          return { ...t, assignedResourceIds: [...current, assetId] };
        }
      }
      return t;
    });

    const updatedRes = resources.map((res) =>
      res.id === assetId
        ? { ...res, status: 'ASSIGNED' as const, status_updated_at: new Date().toISOString() }
        : res
    );

    updateTeamsInCache(updatedTeams);
    updateResourcesInCache(updatedRes);
  };

  const handleRemoveAssetFromUnit = (assetId: string, unitId: string) => {
    const updatedTeams = teams.map((t) =>
      t.id === unitId
        ? { ...t, assignedResourceIds: (t.assignedResourceIds || []).filter((id) => id !== assetId) }
        : t
    );

    const updatedRes = resources.map((res) =>
      res.id === assetId
        ? { ...res, status: 'AVAILABLE' as const, status_updated_at: new Date().toISOString() }
        : res
    );

    updateTeamsInCache(updatedTeams);
    updateResourcesInCache(updatedRes);
  };

  const handleToggleRowSelection = (unitId: string) => {
    setSelectedRowIds((prev) =>
      prev.includes(unitId) ? prev.filter((id) => id !== unitId) : [...prev, unitId]
    );
  };

  const handleBulkVerify = () => {
    const count = selectedRowIds.length;
    const updated = teams.map((u) =>
      selectedRowIds.includes(u.id)
        ? {
            ...u,
            verified: true,
            checks: { radio: true, safety: true, assets: true, leader: !!u.leaderId },
          }
        : u
    );
    updateTeamsInCache(updated);
    setSelectedRowIds([]);
    setDirectoryFeedback({
      tone: 'info',
      message: `Verified NIMS sign-off for ${count} selected ${count === 1 ? 'unit' : 'units'}.`,
    });
  };

  const handleBulkSetStatus = (newStatus: string) => {
    const count = selectedRowIds.length;
    const updated = teams.map((u) => {
      if (selectedRowIds.includes(u.id)) {
        const targetId = newStatus === 'DEPLOYED' || newStatus === 'ON SCENE' ? 'field_ops' : 'staging';
        return { ...u, status: newStatus, targetId };
      }
      return u;
    });
    updateTeamsInCache(updated);
    setSelectedRowIds([]);
    setDirectoryFeedback({
      tone: 'info',
      message: `Updated ${count} selected ${count === 1 ? 'unit' : 'units'} to status ${newStatus}.`,
    });
  };

  const executeDisbandTeam = (unitId: string) => {
    const team = teams.find((t) => t.id === unitId);
    if (!team) return;

    const updatedResponders = responders.map((r) =>
      team.members.includes(r.id) ? { ...r, teamId: null } : r
    );

    const assetsToRelease = team.assignedResourceIds || [];
    const updatedRes = resources.map((res) =>
      assetsToRelease.includes(res.id)
        ? { ...res, status: 'AVAILABLE' as const, status_updated_at: new Date().toISOString() }
        : res
    );

    const updatedTeams = teams.map((t) =>
      t.id === unitId ? ({ ...t, status: 'DEMOBILIZED', targetId: 'demobilized' } as OperationalUnit) : t
    );

    updateTeamsInCache(updatedTeams);
    updateContactsInCache(updatedResponders);
    updateResourcesInCache(updatedRes);

    logToLedger(
      '[UNIT DISBANDED]',
      'medium',
      `Disbanded Operational Unit [${team.name}] (${team.unitClass}). Roster returned to Single Resource pool.`
    );

    setConfirmDisbandUnitId(null);
    setSelectedUnitId(null);
    setModalFeedback(null);
    setDirectoryFeedback({
      tone: 'info',
      message: `Disbanded unit [${team.code}] ${team.name}. Rostered crew and equipment returned to pool.`,
    });
  };

  const openUnitHub = (unitId: string, tab: 'reconciliation' | 'verification' | 'ics204') => {
    setSelectedUnitId(unitId);
    setModalTab(tab);
    setModalFeedback(null);
    setConfirmDisbandUnitId(null);
  };

  return (
    <div className="space-y-5 h-full flex flex-col min-h-0 font-sans selection:bg-[#FBBF24] selection:text-[#0B1120]">
      {/* Module Header Title & Counters */}
      <header className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-[#2b3f66] pb-4 gap-4 print:hidden">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#16233e] border border-[#d97706]/60 rounded-lg">
              <Users className="w-6 h-6 text-[#FBBF24]" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-extrabold tracking-wide text-[#FBBF24] uppercase font-sans m-0">
              Teams Manager
            </h1>
            <HelpTip
              label="Teams Manager & ICS-204 Directory"
              text="Assemble NIMS-typed Strike Teams, Task Forces, and functional units, designate Unit Leaders, reconcile crew & equipment rosters, and generate printable ICS-204 Assignment Lists."
            />
          </div>
          <p className="text-xs text-slate-300 tracking-wide mt-1 pl-1 uppercase">
            ICS-204 Dynamic Units Assembly &amp; Multi-Agency Rosters
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div
            className="cem-teams-subcard px-3 py-2 rounded-lg flex items-center gap-2"
            title="Active personnel currently unassigned and ready to join a unit roster"
          >
            <span className="text-slate-300 font-bold uppercase text-[11px]">Unassigned Pool:</span>
            <span className="cem-teams-status cem-teams-status--staging px-2 py-0.5 text-[11px]">
              {unassignedPersonnel.length} READY
            </span>
          </div>
          <div
            className="cem-teams-subcard px-3 py-2 rounded-lg flex items-center gap-2"
            title="Total deduplicated active operational units in this directory"
          >
            <span className="text-slate-300 font-bold uppercase text-[11px]">Total Units:</span>
            <span className="cem-teams-status cem-teams-status--active px-2 py-0.5 text-[11px]">
              {teams.length} ACTIVE
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setAssemblyFeedback(null);
              setIsAssemblyOpen(true);
            }}
            title="Assemble a new NIMS-typed operational unit and optionally allocate available equipment"
            aria-label="Assemble new operational unit"
            className="cem-teams-btn-primary adaptive-control font-extrabold px-4 py-2 rounded-lg flex items-center gap-2 uppercase tracking-wide transition active:scale-95 cursor-pointer text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
          >
            <Plus className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
            <span>ASSEMBLE NEW UNIT</span>
          </button>
        </div>
      </header>

      {/* Inline Accessible Directory Feedback Banner */}
      {directoryFeedback && (
        <div
          role={directoryFeedback.tone === 'error' ? 'alert' : 'status'}
          className="cem-teams-subcard rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs print:hidden"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Info className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
            <span className="font-semibold text-slate-100">{directoryFeedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setDirectoryFeedback(null)}
            aria-label="Dismiss notification"
            title="Dismiss notification"
            className="p-1 rounded text-slate-300 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Main Directory Layout Container */}
      <section
        aria-label="Active Resource Directory"
        className="cem-teams-surface rounded-xl overflow-hidden shadow-xl print:hidden flex-1 flex flex-col min-h-0"
      >
        {/* Resource Directory Header Banner */}
        <div className="cem-teams-banner px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <Shield className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
            <h2 className="text-xs sm:text-sm font-extrabold tracking-wider text-[#f8fafc] uppercase m-0">
              Active Resource Directory
            </h2>
            {collapsedDuplicateCount > 0 && (
              <span
                className="text-[11px] font-semibold text-slate-300 inline-flex items-center gap-1"
                title="Repeated unit records with identical IDs or names were consolidated automatically to prevent duplicate rows."
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>
                  ({collapsedDuplicateCount} duplicate {collapsedDuplicateCount === 1 ? 'entry' : 'entries'} consolidated)
                </span>
              </span>
            )}
          </div>

          {/* View Modes Switcher */}
          <div
            role="group"
            aria-label="Directory display layout"
            className="cem-teams-subcard p-1 rounded-lg flex items-center gap-1 shrink-0"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'table'}
              title="Display active units in a structured table layout"
              aria-label="Switch to table list view"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 rounded-md text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24] ${
                viewMode === 'table'
                  ? 'cem-teams-btn-primary shadow-sm'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" aria-hidden="true" />
              <span>LIST VIEW</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'grid'}
              title="Display active units as detail summary cards"
              aria-label="Switch to detail card view"
              onClick={() => setViewMode('grid')}
              className={`px-3 py-1.5 rounded-md text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24] ${
                viewMode === 'grid'
                  ? 'cem-teams-btn-primary shadow-sm'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              <span>DETAIL VIEW</span>
            </button>
          </div>
        </div>

        {/* Dynamic Filters Control Bar */}
        <div className="cem-teams-toolbar p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[220px]">
              <Search
                className="w-4 h-4 text-slate-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search units by code, name, class, or leader"
                title="Filter active units by callsign code, unit title, NIMS class, or leader name"
                placeholder="Search unit code, name, class, or leader..."
                className="eoc-input !py-2 !pl-9 !pr-3 !text-xs font-semibold"
              />
            </div>

            {/* Structural Class Filter */}
            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-slate-300 shrink-0" aria-hidden="true" />
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                aria-label="Filter by NIMS unit class"
                title="Filter directory by NIMS structural class"
                className="eoc-input !py-2 !px-3 !text-xs !w-auto font-bold cursor-pointer"
              >
                <option value="ALL">All Class Structures</option>
                <option value="STRIKE TEAM">Strike Team</option>
                <option value="TASK FORCE">Task Force</option>
                <option value="FUNCTIONAL GROUP">Functional Group</option>
                <option value="GEOGRAPHIC DIVISION">Geographic Division</option>
                <option value="COMMAND ELEMENT">Command Element</option>
                <option value="SINGLE RESOURCE">Single Resource</option>
                <option value="SQUAD / CREW">Squad / Crew</option>
                <option value="SUPPORT UNIT">Support Unit</option>
                <option value="STAGING POOL">Staging Pool</option>
              </select>
            </div>

            {/* Operational Status Filter */}
            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by operational unit status"
                title="Filter directory by current unit readiness status"
                className="eoc-input !py-2 !px-3 !text-xs !w-auto font-bold cursor-pointer"
              >
                <option value="ALL">All Status States</option>
                {UNIT_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.value}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Bulk Selection Operations Action Bar */}
          {selectedRowIds.length > 0 && (
            <div className="cem-teams-subcard flex items-center gap-2 px-3 py-1.5 rounded-lg shrink-0">
              <span className="text-[#FBBF24] font-extrabold text-xs">
                {selectedRowIds.length} SELECTED:
              </span>
              <button
                type="button"
                onClick={handleBulkVerify}
                title="Mark all selected units as ICS safety-verified"
                aria-label={`Verify ${selectedRowIds.length} selected units`}
                className="cem-teams-compliance--verified px-2.5 py-1 rounded-md font-extrabold text-[11px] uppercase tracking-wide transition active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
              >
                BULK VERIFY
              </button>
              <button
                type="button"
                onClick={() => handleBulkSetStatus('DEPLOYED')}
                title="Set all selected units to DEPLOYED status"
                aria-label={`Set ${selectedRowIds.length} selected units to Deployed`}
                className="cem-teams-btn-primary px-2.5 py-1 rounded-md font-extrabold text-[11px] uppercase tracking-wide transition active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
              >
                SET DEPLOYED
              </button>
              <button
                type="button"
                onClick={() => setSelectedRowIds([])}
                title="Clear row selection"
                aria-label="Clear row selection"
                className="p-1 rounded text-slate-300 hover:text-white transition cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* VIEW 1: DATA LIST GRID (TABLE VIEW) */}
        {viewMode === 'table' && (
          <div className="flex-1 overflow-auto min-h-0 custom-scroll">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="cem-teams-thead text-[11px] font-extrabold uppercase tracking-wider sticky top-0 z-10">
                  <th scope="col" className="py-3 px-4 w-10 text-center">
                    <input
                      type="checkbox"
                      aria-label="Select all visible units"
                      title="Select or deselect all visible units"
                      checked={selectedRowIds.length === filteredUnits.length && filteredUnits.length > 0}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedRowIds(filteredUnits.map((u) => u.id));
                        } else {
                          setSelectedRowIds([]);
                        }
                      }}
                      className="rounded accent-[#FBBF24] cursor-pointer w-4 h-4"
                    />
                  </th>
                  <th scope="col" className="py-3 px-4">Unit Status</th>
                  <th scope="col" className="py-3 px-4">Callsign Code</th>
                  <th scope="col" className="py-3 px-4">Unit Title &amp; Class</th>
                  <th scope="col" className="py-3 px-4">Unit Leader &amp; Roster</th>
                  <th scope="col" className="py-3 px-4">Assigned Assets</th>
                  <th scope="col" className="py-3 px-4">Safety Compliance</th>
                  <th scope="col" className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2b3f66]/70 text-xs">
                {filteredUnits.length === 0 ? (
                  <tr className="cem-teams-row">
                    <td colSpan={8} className="py-12 text-center text-slate-300 italic">
                      No active operational units match the applied filters.
                    </td>
                  </tr>
                ) : (
                  filteredUnits.map((unit) => {
                    const unitAssets = resources.filter((a) =>
                      (unit.assignedResourceIds || []).includes(a.id)
                    );
                    const leader = responders.find((p) => p.id === unit.leaderId);
                    const additionalCrew = getAdditionalCrewCount(unit, leader ? leader.id : null);
                    const isSelected = selectedRowIds.includes(unit.id);
                    const statusMeta = getUnitStatusMeta(unit.status);

                    return (
                      <tr
                        key={unit.id}
                        className={`cem-teams-row cursor-pointer ${
                          isSelected ? 'cem-teams-row--selected' : ''
                        }`}
                        onClick={() => openUnitHub(unit.id, 'reconciliation')}
                      >
                        <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Select unit ${unit.name} (${unit.code})`}
                            title={`Select ${unit.name} for bulk actions`}
                            checked={isSelected}
                            onChange={() => handleToggleRowSelection(unit.id)}
                            className="rounded accent-[#FBBF24] cursor-pointer w-4 h-4"
                          />
                        </td>

                        <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                          <div
                            className={`inline-flex items-center gap-1.5 px-2 py-1 ${getStatusClassName(statusMeta.tone)}`}
                            title={`${statusMeta.shortLabel}: ${statusMeta.description}`}
                          >
                            {renderStatusIcon(statusMeta.tone)}
                            <select
                              value={unit.status}
                              aria-label={`Operational status for ${unit.name}`}
                              title={`Change status for ${unit.name} (currently ${statusMeta.shortLabel})`}
                              onChange={(e) => handleStatusChange(unit.id, e.target.value)}
                              className="bg-transparent text-inherit text-[11px] font-extrabold uppercase tracking-wide outline-none cursor-pointer pr-1 focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                            >
                              {UNIT_STATUS_OPTIONS.map((opt) => (
                                <option
                                  key={opt.value}
                                  value={opt.value}
                                  className="bg-[#111b31] text-slate-100"
                                >
                                  {opt.shortLabel}
                                </option>
                              ))}
                            </select>
                          </div>
                        </td>

                        <td className="py-3 px-4 font-extrabold text-[#FBBF24] whitespace-nowrap">
                          <span className="text-[13px] tracking-wider font-mono">[{unit.code}]</span>
                        </td>

                        <td className="py-3 px-4">
                          <div className="font-extrabold text-slate-100 uppercase tracking-wide">
                            {unit.name}
                          </div>
                          <div className="text-[11px] text-slate-300 tracking-wide uppercase mt-0.5">
                            {unit.unitClass}
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          {leader ? (
                            <div
                              className="flex flex-wrap items-center gap-2"
                              title={`Unit Leader: ${leader.name} (${leader.callsign}). Additional crew: ${additionalCrew}.`}
                            >
                              <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                              <span className="font-bold text-slate-100">{leader.name}</span>
                              <span className="cem-teams-subcard text-slate-200 text-[11px] px-2 py-0.5 rounded font-bold">
                                +{additionalCrew} CREW
                              </span>
                            </div>
                          ) : (
                            <span
                              className="cem-teams-leader-missing inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-extrabold text-[11px] uppercase tracking-wide"
                              title="No Unit Leader designated. Click Manage to assign a leader from rostered crew."
                            >
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>NO ASSIGNED LEADER</span>
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          {unitAssets.length === 0 ? (
                            <span className="text-slate-300 italic text-xs">None assigned</span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {unitAssets.map((a) => (
                                <span
                                  key={a.id}
                                  title={`${a.kind} (${a.typing}) — ${a.base_location}`}
                                  className="cem-teams-status cem-teams-status--staging text-[11px] px-2 py-0.5 inline-flex items-center gap-1"
                                >
                                  {getResourceIcon(a.kind, a.category)}
                                  <span>[{a.id}]</span>
                                </span>
                              ))}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          {unit.verified ? (
                            <span
                              title="NIMS safety & operational compliance checklist verified and signed off"
                              className="cem-teams-compliance--verified inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-extrabold uppercase tracking-wide whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>ICS SIGNED</span>
                            </span>
                          ) : (
                            <span
                              title="Compliance checklist and sign-off still pending. Open Manage to verify."
                              className="cem-teams-compliance--pending inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-extrabold uppercase tracking-wide whitespace-nowrap"
                            >
                              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>PENDING RECONCILE</span>
                            </span>
                          )}
                        </td>

                        <td
                          className="py-3 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openUnitHub(unit.id, 'reconciliation')}
                              title={`Manage crew roster, assets, and verification for ${unit.name}`}
                              aria-label={`Manage unit ${unit.name} (${unit.code})`}
                              className="cem-teams-btn-manage font-extrabold px-3 py-1.5 rounded-lg text-[11px] uppercase tracking-wide transition active:scale-95 inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>MANAGE</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openUnitHub(unit.id, 'ics204')}
                              title={`Open printable ICS-204 Division/Group Assignment List for ${unit.name}`}
                              aria-label={`Open ICS-204 form for ${unit.name} (${unit.code})`}
                              className="cem-teams-btn-secondary font-extrabold px-3 py-1.5 rounded-lg text-[11px] uppercase tracking-wide transition active:scale-95 inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                            >
                              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>ICS-204</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* VIEW 2: DETAIL CARDS VIEW */}
        {viewMode === 'grid' && (
          <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 min-h-0 custom-scroll">
            {filteredUnits.length === 0 ? (
              <div className="col-span-full py-12 text-center text-slate-300 italic text-sm">
                No active operational units match the applied filters.
              </div>
            ) : (
              filteredUnits.map((unit) => {
                const crewCount = unit.members.length;
                const unitAssets = resources.filter((a) =>
                  (unit.assignedResourceIds || []).includes(a.id)
                );
                const leader = responders.find((p) => p.id === unit.leaderId);
                const statusMeta = getUnitStatusMeta(unit.status);

                return (
                  <article
                    key={unit.id}
                    className="cem-teams-subcard rounded-xl p-4 space-y-4 transition flex flex-col justify-between cursor-pointer"
                    onClick={() => openUnitHub(unit.id, 'reconciliation')}
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-[#2b3f66]/70 pb-3">
                      <div className="min-w-0">
                        <span className="text-xs font-extrabold text-[#FBBF24] tracking-wider font-mono">
                          [{unit.code}]
                        </span>
                        <h3 className="font-extrabold text-slate-100 text-sm mt-0.5 uppercase tracking-wide">
                          {unit.name}
                        </h3>
                        <span className="text-[11px] text-slate-300 uppercase tracking-wide">
                          {unit.unitClass}
                        </span>
                      </div>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] ${getStatusClassName(statusMeta.tone)}`}
                          title={statusMeta.description}
                        >
                          {renderStatusIcon(statusMeta.tone)}
                          <span>{statusMeta.shortLabel}</span>
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-extrabold uppercase ${
                            unit.verified
                              ? 'cem-teams-compliance--verified'
                              : 'cem-teams-compliance--pending'
                          }`}
                        >
                          {unit.verified ? (
                            <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                          ) : (
                            <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                          )}
                          <span>{unit.verified ? 'ICS SIGNED' : 'PENDING RECONCILE'}</span>
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-300">
                      <div className="flex items-center gap-2">
                        <span className="font-bold uppercase">Leader:</span>
                        {leader ? (
                          <span className="text-slate-100 font-extrabold">{leader.name}</span>
                        ) : (
                          <span className="cem-teams-leader-missing inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-extrabold">
                            <AlertCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>NO ASSIGNED LEADER</span>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold uppercase">Roster Headcount:</span>
                        <span className="text-[#FBBF24] font-extrabold">{crewCount} ACTIVE MEMBERS</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold uppercase">Assigned Assets:</span>
                        <span className="text-slate-100 font-bold">
                          {unitAssets.map((a) => a.id).join(', ') || 'None'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold uppercase">Comms:</span>
                        <span className="text-sky-300 font-bold">{unit.radioFreq}</span>
                      </div>
                    </div>

                    <div
                      className="pt-3 border-t border-[#2b3f66]/70 flex items-center justify-between gap-2 text-xs font-bold"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleVerify(unit.id)}
                        title={
                          unit.verified
                            ? `Revoke ICS compliance sign-off for ${unit.name}`
                            : `Quickly sign off NIMS compliance for ${unit.name}`
                        }
                        aria-label={
                          unit.verified
                            ? `Revoke sign-off for ${unit.name}`
                            : `Quick sign-off for ${unit.name}`
                        }
                        className="cem-teams-btn-secondary px-2.5 py-1.5 rounded-lg uppercase tracking-wide text-[11px] font-extrabold cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                      >
                        {unit.verified ? 'REVOKE SIGN-OFF' : 'QUICK SIGN-OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openUnitHub(unit.id, 'reconciliation')}
                        title={`Open full unit hub for ${unit.name}`}
                        aria-label={`Open unit hub for ${unit.name}`}
                        className="cem-teams-btn-primary text-[11px] font-extrabold px-3 py-1.5 rounded-lg transition active:scale-95 uppercase tracking-wide cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                      >
                        OPEN UNIT HUB
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        )}
      </section>

      {/* ==========================================
          CENTER-SCREEN DETAILED MODAL HUB (ROSTER / SIGN-OFF / ICS-204)
          ========================================== */}
      {activeUnit && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Unit Hub for ${activeUnit.name}`}
          className="fixed inset-0 z-50 bg-[#0B1120]/80 backdrop-blur-md flex items-center justify-center p-4 print:p-0 print:static print:bg-white"
        >
          <div className="cem-teams-surface w-full max-w-5xl h-[88vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden print:h-auto print:border-none print:shadow-none print:bg-white">
            {/* Modal Top Navigation Header */}
            <div className="cem-teams-toolbar p-4 flex flex-wrap items-center justify-between gap-3 print:hidden shrink-0">
              <div>
                <h2 className="text-base font-extrabold text-slate-100 tracking-wide uppercase m-0">
                  [{activeUnit.code}] {activeUnit.name}
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 mt-0.5">
                  <span className="text-[#FBBF24] uppercase font-extrabold">{activeUnit.unitClass}</span>
                  <span aria-hidden="true">·</span>
                  <span>Work Location: {activeUnit.workLocation}</span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleToggleVerify(activeUnit.id)}
                  title={
                    activeUnit.verified
                      ? 'Unit is verified. Click to revoke sign-off.'
                      : 'Click to verify and record NIMS compliance sign-off.'
                  }
                  aria-label={
                    activeUnit.verified ? 'Revoke unit sign-off' : 'Verify unit compliance sign-off'
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24] ${
                    activeUnit.verified
                      ? 'cem-teams-compliance--verified'
                      : 'cem-teams-compliance--pending'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{activeUnit.verified ? 'ICS SIGNED' : 'PENDING RECONCILE'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDisbandUnitId(activeUnit.id)}
                  className="cem-teams-btn-danger font-extrabold p-2 rounded-lg transition active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                  title="Disband Operational Unit and return crew and assets to pool"
                  aria-label={`Disband unit ${activeUnit.name}`}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUnitId(null);
                    setConfirmDisbandUnitId(null);
                    setModalFeedback(null);
                  }}
                  title="Close Unit Hub"
                  aria-label="Close Unit Hub"
                  className="cem-teams-btn-secondary p-1.5 rounded-lg transition active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Inline Two-Step Disband Confirmation */}
            {confirmDisbandUnitId === activeUnit.id && (
              <div
                role="alert"
                className="cem-teams-leader-missing mx-4 mt-3 px-4 py-3 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs print:hidden"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="font-bold">
                    Disband unit [{activeUnit.code}] {activeUnit.name}? All rostered personnel and
                    equipment will return to the Single Resource pool.
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmDisbandUnitId(null)}
                    className="cem-teams-btn-secondary px-3 py-1.5 rounded-lg font-extrabold text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => executeDisbandTeam(activeUnit.id)}
                    className="cem-teams-btn-danger px-3 py-1.5 rounded-lg font-extrabold text-xs cursor-pointer"
                  >
                    Confirm Disband
                  </button>
                </div>
              </div>
            )}

            {/* Inline Modal Error / Notice */}
            {modalFeedback && (
              <div
                role="alert"
                className="cem-teams-leader-missing mx-4 mt-3 px-4 py-2.5 rounded-lg flex items-center justify-between gap-3 text-xs print:hidden"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="font-bold">{modalFeedback.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setModalFeedback(null)}
                  aria-label="Dismiss alert"
                  title="Dismiss alert"
                  className="p-1 rounded hover:opacity-80 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Modal Internal Navigation Tab Selectors */}
            <div
              role="tablist"
              aria-label="Unit hub sections"
              className="cem-teams-toolbar px-4 flex flex-wrap items-center gap-2 text-xs sm:text-sm shrink-0 print:hidden"
            >
              <button
                type="button"
                role="tab"
                aria-selected={modalTab === 'reconciliation'}
                onClick={() => setModalTab('reconciliation')}
                className={`py-3 px-4 border-b-2 font-extrabold tracking-wide flex items-center gap-2 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24] ${
                  modalTab === 'reconciliation'
                    ? 'border-[#FBBF24] text-[#FBBF24]'
                    : 'border-transparent text-slate-300 hover:text-white'
                }`}
              >
                <Users className="w-4 h-4" aria-hidden="true" />
                <span>1. Crew &amp; Assets</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={modalTab === 'verification'}
                onClick={() => setModalTab('verification')}
                className={`py-3 px-4 border-b-2 font-extrabold tracking-wide flex items-center gap-2 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24] ${
                  modalTab === 'verification'
                    ? 'border-[#FBBF24] text-[#FBBF24]'
                    : 'border-transparent text-slate-300 hover:text-white'
                }`}
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>2. Verification</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={modalTab === 'ics204'}
                onClick={() => setModalTab('ics204')}
                className={`py-3 px-4 border-b-2 font-extrabold tracking-wide flex items-center gap-2 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24] ${
                  modalTab === 'ics204'
                    ? 'border-[#FBBF24] text-[#FBBF24]'
                    : 'border-transparent text-slate-300 hover:text-white'
                }`}
              >
                <FileText className="w-4 h-4" aria-hidden="true" />
                <span>3. Print ICS-204</span>
              </button>
            </div>

            {/* Modal Tab Workspace */}
            <div className="flex-1 overflow-y-auto p-5 text-xs space-y-5 custom-scroll">
              {/* TAB 1: CREW & ASSETS ALLOCATION */}
              {modalTab === 'reconciliation' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                  {/* Left Column: Assigned Unit Crew & Assets */}
                  <div className="space-y-4">
                    {/* Unit Crew Roster */}
                    <div className="cem-teams-subcard rounded-xl p-4 space-y-4">
                      <div className="flex items-center justify-between border-b border-[#2b3f66]/70 pb-2">
                        <span className="font-extrabold text-[#FBBF24] uppercase tracking-wider flex items-center gap-2 text-xs">
                          <Users className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
                          <span>
                            Rostered Crew ({responders.filter((p) => p.teamId === activeUnit.id).length})
                          </span>
                        </span>
                      </div>

                      <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1 custom-scroll">
                        {responders.filter((p) => p.teamId === activeUnit.id).length === 0 ? (
                          <div className="text-center py-8 text-slate-300 italic">
                            No crew personnel assigned to this unit yet.
                          </div>
                        ) : (
                          responders
                            .filter((p) => p.teamId === activeUnit.id)
                            .map((p) => {
                              const isLeader = activeUnit.leaderId === p.id;
                              return (
                                <div
                                  key={p.id}
                                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                                    isLeader
                                      ? 'cem-teams-row--selected border-[#d97706]'
                                      : 'cem-teams-surface'
                                  }`}
                                >
                                  <div className="leading-snug min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-extrabold text-slate-100">{p.name}</span>
                                      {isLeader && (
                                        <span className="cem-teams-btn-primary text-[10px] font-extrabold px-2 py-0.5 rounded">
                                          UNIT LEADER
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[11px] text-slate-300 uppercase mt-0.5">
                                      {p.role} &bull; {p.agency}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    {!isLeader && (
                                      <button
                                        type="button"
                                        onClick={() => handleSetUnitLeader(activeUnit.id, p.id)}
                                        title={`Designate ${p.name} as Unit Leader`}
                                        aria-label={`Make ${p.name} Unit Leader`}
                                        className="cem-teams-btn-manage px-2.5 py-1 rounded-lg text-[11px] font-extrabold uppercase transition active:scale-95 cursor-pointer"
                                      >
                                        MAKE LEADER
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleUnassignPersonnel(p.id)}
                                      className="p-1.5 text-slate-300 hover:text-red-400 transition cursor-pointer rounded"
                                      title={`Return ${p.name} to the unassigned pool`}
                                      aria-label={`Unassign ${p.name}`}
                                    >
                                      <X className="w-4 h-4" aria-hidden="true" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })
                        )}
                      </div>

                      {/* Dropdown Add Crew Member */}
                      {unassignedPersonnel.length > 0 && (
                        <div className="pt-2 border-t border-[#2b3f66]/70">
                          <label
                            htmlFor="cem-add-crew-select"
                            className="block text-slate-300 text-[11px] font-extrabold uppercase mb-1.5"
                          >
                            Add Member to Crew
                          </label>
                          <select
                            id="cem-add-crew-select"
                            value=""
                            onChange={(e) => {
                              if (e.target.value) {
                                handleAssignPersonnel(e.target.value, activeUnit.id);
                              }
                            }}
                            className="eoc-input !py-2 !px-3 !text-xs font-bold cursor-pointer"
                          >
                            <option value="">-- Select Unassigned Pool Member --</option>
                            {unassignedPersonnel.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name} — {r.role}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    {/* Unit Physical Assets */}
                    <div className="cem-teams-subcard rounded-xl p-4 space-y-4">
                      <div className="flex items-center justify-between border-b border-[#2b3f66]/70 pb-2">
                        <span className="font-extrabold text-[#FBBF24] uppercase tracking-wider flex items-center gap-2 text-xs">
                          <Box className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
                          <span>Assigned Assets ({(activeUnit.assignedResourceIds || []).length})</span>
                        </span>
                      </div>

                      <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1 custom-scroll">
                        {!activeUnit.assignedResourceIds || activeUnit.assignedResourceIds.length === 0 ? (
                          <div className="text-center py-8 text-slate-300 italic">
                            No physical assets assigned to this unit.
                          </div>
                        ) : (
                          resources
                            .filter((a) => (activeUnit.assignedResourceIds || []).includes(a.id))
                            .map((res) => (
                              <div
                                key={res.id}
                                className="p-3 cem-teams-surface rounded-xl flex items-center justify-between gap-2"
                              >
                                <div className="flex items-start gap-2.5 min-w-0">
                                  <div className="mt-0.5 shrink-0">
                                    {getResourceIcon(res.kind, res.category)}
                                  </div>
                                  <div className="leading-tight">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-extrabold text-[#FBBF24]">[{res.id}]</span>
                                      <span className="font-extrabold text-slate-100 uppercase">
                                        {res.kind}
                                      </span>
                                      <span className="text-[11px] cem-teams-subcard px-1.5 py-0.5 rounded font-bold">
                                        {res.typing}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-slate-300 uppercase mt-0.5 truncate m-0">
                                      Base: {res.base_location}
                                    </p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveAssetFromUnit(res.id, activeUnit.id)}
                                  className="p-1.5 text-slate-300 hover:text-red-400 transition cursor-pointer shrink-0 rounded"
                                  title={`Detach asset ${res.id} and return to available pool`}
                                  aria-label={`Detach asset ${res.id}`}
                                >
                                  <X className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>
                            ))
                        )}
                      </div>

                      {/* Dropdown Add Asset */}
                      {resources.filter((r) => r.status === 'AVAILABLE').length > 0 && (
                        <div className="pt-2 border-t border-[#2b3f66]/70">
                          <label
                            htmlFor="cem-attach-asset-select"
                            className="block text-slate-300 text-[11px] font-extrabold uppercase mb-1.5"
                          >
                            Attach Physical Asset
                          </label>
                          <select
                            id="cem-attach-asset-select"
                            value=""
                            onChange={(e) => {
                              if (e.target.value) {
                                handleAssignAssetToUnit(e.target.value, activeUnit.id);
                              }
                            }}
                            className="eoc-input !py-2 !px-3 !text-xs font-bold cursor-pointer"
                          >
                            <option value="">-- Select Available Asset --</option>
                            {resources
                              .filter((r) => r.status === 'AVAILABLE')
                              .map((r) => (
                                <option key={r.id} value={r.id}>
                                  [{r.id}] {r.kind} ({r.typing})
                                </option>
                              ))}
                          </select>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Column: General Unassigned Pool Directory */}
                  <div className="cem-teams-subcard rounded-xl p-4 space-y-4">
                    <div className="flex items-center justify-between border-b border-[#2b3f66]/70 pb-2">
                      <span className="font-extrabold text-emerald-300 uppercase tracking-wider flex items-center gap-2 text-xs">
                        <UserPlus className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                        <span>Available Unassigned Pool ({unassignedPersonnel.length})</span>
                      </span>
                    </div>

                    <div className="space-y-2 max-h-[490px] overflow-y-auto pr-1 custom-scroll">
                      {unassignedPersonnel.length === 0 ? (
                        <div className="text-center py-12 text-slate-300 italic">
                          All active personnel are assigned to operational rosters.
                        </div>
                      ) : (
                        unassignedPersonnel.map((p) => (
                          <div
                            key={p.id}
                            className="p-3 cem-teams-surface rounded-xl flex items-center justify-between gap-2"
                          >
                            <div className="leading-snug min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-[#FBBF24]">[{p.callsign}]</span>
                                <span className="font-bold text-slate-100 truncate">{p.name}</span>
                              </div>
                              <div className="text-[11px] text-slate-300 uppercase mt-0.5">
                                {p.role} &bull; {p.agency}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleAssignPersonnel(p.id, activeUnit.id)}
                              title={`Assign ${p.name} to ${activeUnit.name}`}
                              aria-label={`Assign ${p.name} to ${activeUnit.name}`}
                              className="cem-teams-compliance--verified px-3 py-1.5 font-extrabold rounded-lg text-[11px] uppercase tracking-wide transition active:scale-95 cursor-pointer shrink-0"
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
                <div className="space-y-5">
                  <div className="cem-teams-subcard rounded-xl p-5 space-y-4">
                    <h3 className="font-extrabold text-[#FBBF24] uppercase tracking-wider border-b border-[#2b3f66]/70 pb-2.5 text-xs m-0">
                      NIMS Safety &amp; Operational Verification Checklist
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <label className="flex items-start gap-3 p-3 cem-teams-surface rounded-xl cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={activeUnit.checks.radio}
                          onChange={(e) => {
                            const val = e.target.checked;
                            const updated = teams.map((u) =>
                              u.id === activeUnit.id ? { ...u, checks: { ...u.checks, radio: val } } : u
                            );
                            updateTeamsInCache(updated);
                          }}
                          className="rounded accent-[#FBBF24] cursor-pointer mt-0.5 w-4 h-4"
                        />
                        <div className="leading-snug">
                          <div className="font-bold text-slate-100">
                            1. Primary Radio Communications Established
                          </div>
                          <div className="text-[11px] text-slate-300 mt-0.5">
                            Channel: {activeUnit.radioFreq} tested and open.
                          </div>
                        </div>
                      </label>

                      <label className="flex items-start gap-3 p-3 cem-teams-surface rounded-xl cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={activeUnit.checks.leader}
                          onChange={(e) => {
                            const val = e.target.checked;
                            const updated = teams.map((u) =>
                              u.id === activeUnit.id ? { ...u, checks: { ...u.checks, leader: val } } : u
                            );
                            updateTeamsInCache(updated);
                          }}
                          className="rounded accent-[#FBBF24] cursor-pointer mt-0.5 w-4 h-4"
                        />
                        <div className="leading-snug">
                          <div className="font-bold text-slate-100">
                            2. Designated Unit Leader Check
                          </div>
                          <div className="text-[11px] text-slate-300 mt-0.5">
                            Supervisory span of control confirmed.
                          </div>
                        </div>
                      </label>

                      <label className="flex items-start gap-3 p-3 cem-teams-surface rounded-xl cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={activeUnit.checks.safety}
                          onChange={(e) => {
                            const val = e.target.checked;
                            const updated = teams.map((u) =>
                              u.id === activeUnit.id ? { ...u, checks: { ...u.checks, safety: val } } : u
                            );
                            updateTeamsInCache(updated);
                          }}
                          className="rounded accent-[#FBBF24] cursor-pointer mt-0.5 w-4 h-4"
                        />
                        <div className="leading-snug">
                          <div className="font-bold text-slate-100">
                            3. Operational Safety Briefing Completed
                          </div>
                          <div className="text-[11px] text-slate-300 mt-0.5">
                            Crew briefed on boundaries, hazards, and assignment objectives.
                          </div>
                        </div>
                      </label>

                      <label className="flex items-start gap-3 p-3 cem-teams-surface rounded-xl cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={activeUnit.checks.assets}
                          onChange={(e) => {
                            const val = e.target.checked;
                            const updated = teams.map((u) =>
                              u.id === activeUnit.id ? { ...u, checks: { ...u.checks, assets: val } } : u
                            );
                            updateTeamsInCache(updated);
                          }}
                          className="rounded accent-[#FBBF24] cursor-pointer mt-0.5 w-4 h-4"
                        />
                        <div className="leading-snug">
                          <div className="font-bold text-slate-100">
                            4. Physical Assets Audited
                          </div>
                          <div className="text-[11px] text-slate-300 mt-0.5">
                            Assigned logistics and equipment verified on roster.
                          </div>
                        </div>
                      </label>
                    </div>

                    <div className="pt-3 border-t border-[#2b3f66]/70 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleToggleVerify(activeUnit.id)}
                        className={`px-4 py-2 rounded-lg font-extrabold text-xs uppercase tracking-wide transition active:scale-95 cursor-pointer ${
                          activeUnit.verified
                            ? 'cem-teams-btn-danger'
                            : 'cem-teams-compliance--verified'
                        }`}
                      >
                        {activeUnit.verified ? 'REVOKE SIGN-OFF' : 'VERIFY & REGISTER SIGN-OFF'}
                      </button>
                    </div>
                  </div>

                  <div className="cem-teams-subcard rounded-xl p-5 space-y-3">
                    <h3 className="font-extrabold text-slate-200 uppercase tracking-wider text-xs m-0">
                      Compliance Sign-Off Ledger
                    </h3>
                    <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1 custom-scroll">
                      {activeUnit.verificationLog.length === 0 ? (
                        <div className="text-slate-300 italic py-2 text-xs">
                          No compliance sign-offs recorded for the current operational period.
                        </div>
                      ) : (
                        activeUnit.verificationLog.map((log, idx) => (
                          <div
                            key={`${log.timestamp}-${idx}`}
                            className="p-3 cem-teams-surface rounded-lg flex items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <span className="text-[#FBBF24] font-extrabold">{log.user}:</span>{' '}
                              <span className="text-slate-100">{log.note}</span>
                            </div>
                            <span className="text-slate-300 text-[11px] shrink-0 font-bold">
                              {log.timestamp}
                            </span>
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
                  <div className="cem-teams-subcard flex items-center justify-between p-3 rounded-lg print:hidden">
                    <span className="text-[#FBBF24] font-extrabold uppercase tracking-wider text-xs">
                      ICS-204 Hardcopy Generator
                    </span>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      title="Print this ICS-204 Division/Group Assignment List"
                      aria-label="Print ICS-204 Assignment List"
                      className="cem-teams-btn-primary px-4 py-2 rounded-lg font-extrabold flex items-center gap-2 uppercase tracking-wide text-xs transition active:scale-95 cursor-pointer"
                    >
                      <Printer className="w-4 h-4" aria-hidden="true" />
                      <span>PRINT ICS-204 FORM</span>
                    </button>
                  </div>

                  {/* HARDCOPY REPLICA CONTAINER */}
                  <style
                    dangerouslySetInnerHTML={{
                      __html: `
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
                  `,
                    }}
                  />
                  <div
                    id="print-ics-204-form"
                    className="bg-white text-slate-950 p-8 rounded-lg shadow-xl font-sans max-w-4xl mx-auto border-2 border-slate-900 print:shadow-none print:max-w-none print:p-0"
                  >
                    <div className="border-b-2 border-slate-900 pb-2 mb-4 flex justify-between items-center">
                      <div>
                        <h1 className="text-xl font-black uppercase tracking-tight font-sans m-0">
                          DIVISION / GROUP ASSIGNMENT LIST (ICS 204)
                        </h1>
                        <p className="text-[11px] font-sans font-bold uppercase text-slate-700 leading-none mt-1 m-0">
                          INCIDENT COMMAND SYSTEM &bull; NIMS COMPLIANT HARDCOPY LAYOUT
                        </p>
                      </div>
                      <div className="text-right text-[11px] border-l-2 border-slate-900 pl-3 font-mono">
                        <div>
                          <strong>CONTROL NO:</strong> CASC-{activeUnit.code}
                        </div>
                        <div>
                          <strong>VERIFIED:</strong> {activeUnit.verified ? 'YES' : 'PENDING'}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 border-2 border-slate-900 text-[11px] font-sans mb-4">
                      <div className="p-2 border-r border-b border-slate-900">
                        <strong>1. INCIDENT NAME:</strong>
                        <br />
                        <span className="text-xs font-black uppercase">
                          CASCADIA EMERGENCY OPERATIONS
                        </span>
                      </div>
                      <div className="p-2 border-b border-slate-900">
                        <strong>2. OPERATIONAL PERIOD:</strong>
                        <br />
                        <span className="font-bold">{activeUnit.operationalPeriod}</span>
                      </div>
                      <div className="p-2 border-r border-slate-900">
                        <strong>3. DIVISION / GROUP / OPERATIONAL UNIT:</strong>
                        <br />
                        <span className="text-sm font-black uppercase">
                          [{activeUnit.code}] {activeUnit.name}
                        </span>
                      </div>
                      <div className="p-2">
                        <strong>4. STRUCTURAL CLASS / TYPE:</strong>
                        <br />
                        <span className="font-bold uppercase">{activeUnit.unitClass}</span>
                      </div>
                    </div>

                    <div className="border-2 border-slate-900 mb-4">
                      <div className="bg-slate-100 border-b border-slate-900 p-1.5 text-[11px] font-bold font-sans uppercase">
                        5. ASSIGNED RESOURCES &amp; ROSTERED CREW
                      </div>
                      <table className="w-full text-[11px] font-sans text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-900 bg-slate-50 font-bold">
                            <th className="p-2 border-r border-slate-900 w-1/4">ROLE / ICS POSITION</th>
                            <th className="p-2 border-r border-slate-900 w-1/4">NAME</th>
                            <th className="p-2 border-r border-slate-900 w-1/4">AGENCY</th>
                            <th className="p-2">SPECIALIST / ESF CODES</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-900">
                          {responders.filter((p) => p.teamId === activeUnit.id).length === 0 ? (
                            <tr>
                              <td colSpan={4} className="p-4 text-center text-slate-600 italic">
                                NO ACTIVE RESPONDERS ASSIGNED TO THE ROSTER
                              </td>
                            </tr>
                          ) : (
                            responders
                              .filter((p) => p.teamId === activeUnit.id)
                              .map((p) => (
                                <tr key={p.id} className="divide-x divide-slate-900">
                                  <td className="p-2 font-bold uppercase">
                                    {activeUnit.leaderId === p.id ? 'UNIT LEADER' : 'CREW MEMBER'}
                                  </td>
                                  <td className="p-2 uppercase">{p.name}</td>
                                  <td className="p-2 uppercase">{p.agency}</td>
                                  <td className="p-2 uppercase">
                                    {p.skills ? p.skills.join(', ') : 'BLS, RESCUE'}
                                  </td>
                                </tr>
                              ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Assigned physical equipment assets under ICS 204 */}
                    <div className="border-2 border-slate-900 mb-4">
                      <div className="bg-slate-100 border-b border-slate-900 p-1.5 text-[11px] font-bold font-sans uppercase">
                        6. ASSIGNED LOGISTICS &amp; EQUIPMENT ASSETS
                      </div>
                      <table className="w-full text-[11px] font-sans text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-900 bg-slate-50 font-bold">
                            <th className="p-2 border-r border-slate-900 w-1/3">RESOURCE ID / TAG</th>
                            <th className="p-2 border-r border-slate-900 w-1/3">FUNCTIONAL KIND</th>
                            <th className="p-2">NIMS TYPING</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-900">
                          {resources.filter((a) => (activeUnit.assignedResourceIds || []).includes(a.id))
                            .length === 0 ? (
                            <tr>
                              <td colSpan={3} className="p-3 text-center text-slate-600 italic">
                                NO LOGISTICAL / EQUIPMENT ASSETS ASSIGNED TO THE UNIT
                              </td>
                            </tr>
                          ) : (
                            resources
                              .filter((a) => (activeUnit.assignedResourceIds || []).includes(a.id))
                              .map((a) => (
                                <tr key={a.id} className="divide-x divide-slate-900">
                                  <td className="p-2 font-mono font-bold">[{a.id}]</td>
                                  <td className="p-2 uppercase">{a.kind}</td>
                                  <td className="p-2 font-bold uppercase">{a.typing}</td>
                                </tr>
                              ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="grid grid-cols-1 border-2 border-slate-900 text-[11px] font-sans mb-4">
                      <div className="p-2 border-b border-slate-900">
                        <strong>7. OPERATIONAL WORK LOCATION:</strong>
                        <br />
                        <span className="text-xs font-bold uppercase">{activeUnit.workLocation}</span>
                      </div>
                      <div>
                        <div className="bg-slate-100 border-b border-slate-900 p-1.5 font-bold uppercase">
                          8. COMMUNICATIONS (RADIO AND/OR PHONE) MATRIX
                        </div>
                        <table className="w-full text-[11px] font-sans text-left border-collapse">
                          <thead>
                            <tr className="border-b border-slate-900 bg-slate-50 font-bold">
                              <th className="p-1.5 border-r border-slate-900 w-1/4">SYSTEM / CACHE</th>
                              <th className="p-1.5 border-r border-slate-900 w-1/6">CHANNEL</th>
                              <th className="p-1.5 border-r border-slate-900 w-1/4">FUNCTION</th>
                              <th className="p-1.5 border-r border-slate-900 w-1/5">FREQUENCY</th>
                              <th className="p-1.5">REMARKS</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-900">
                            <tr className="divide-x divide-slate-900">
                              <td className="p-1.5 font-bold">LMR CASCADIA</td>
                              <td className="p-1.5">OPS 4</td>
                              <td className="p-1.5">OPERATIONAL TEAM COMM</td>
                              <td className="p-1.5 font-mono font-bold">{activeUnit.radioFreq}</td>
                              <td className="p-1.5">PRIMARY COMMAND CHANNEL</td>
                            </tr>
                            <tr className="divide-x divide-slate-900">
                              <td className="p-1.5 font-bold">LMR CASCADIA</td>
                              <td className="p-1.5">GUARD 1</td>
                              <td className="p-1.5">SAFETY &amp; CALLOUT</td>
                              <td className="p-1.5 font-mono">156.050 MHz</td>
                              <td className="p-1.5">SECONDARY / EMERGENCY</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="border-2 border-slate-900 p-3 mb-6 text-[11px] font-sans">
                      <strong>9. SPECIAL INSTRUCTIONS / SPECIFIC ACTIONS:</strong>
                      <p className="mt-1 bg-slate-50 p-2 border border-slate-300 leading-relaxed uppercase m-0">
                        {activeUnit.specialInstructions}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-[10px] font-sans border-t-2 border-slate-900 pt-4 uppercase">
                      <div>
                        <strong>PREPARED BY (RESOURCE UNIT LEADER):</strong>
                        <br />
                        <span className="text-xs font-bold font-mono">WATCH STAFF COMMAND UNIT</span>
                      </div>
                      <div>
                        <strong>APPROVED BY (OPERATIONS SECTION CHIEF):</strong>
                        <br />
                        <span className="text-xs font-bold underline">
                          {activeUnit.verified
                            ? 'DIGITALLY VERIFIED SIGN-OFF'
                            : '[PENDING FINAL FIELD SIGN-OFF]'}
                        </span>
                      </div>
                    </div>

                    <p className="mt-6 pt-2 border-t border-slate-300 text-[10px] text-slate-600 text-center m-0">
                      &copy; 2026 Cascadia Emergency Management, LLC. All rights reserved.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==========================================
          ASSEMBLE NEW UNIT MODAL
          ========================================== */}
      {isAssemblyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Assemble New Operational Unit"
          className="fixed inset-0 z-50 bg-[#0B1120]/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="cem-teams-surface w-full max-w-lg rounded-2xl p-6 space-y-4 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#2b3f66] pb-3">
              <h2 className="font-extrabold text-[#FBBF24] text-sm tracking-wide uppercase flex items-center gap-2 m-0">
                <Plus size={16} className="stroke-[2.75]" aria-hidden="true" />
                <span>Assemble New Operational Unit</span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  setIsAssemblyOpen(false);
                  setAssemblyFeedback(null);
                }}
                title="Close assembly dialog"
                aria-label="Close assemble unit dialog"
                className="cem-teams-btn-secondary p-1 rounded-lg transition cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {assemblyFeedback && (
              <div
                role="alert"
                className="cem-teams-leader-missing rounded-lg p-3 flex items-start gap-2 text-xs font-bold"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{assemblyFeedback.message}</span>
              </div>
            )}

            <form onSubmit={handleAssembleUnit} className="space-y-4">
              <div>
                <label
                  htmlFor="cem-new-unit-name"
                  className="block text-slate-200 text-xs font-extrabold uppercase mb-1.5"
                >
                  Unit / Team Name
                </label>
                <input
                  id="cem-new-unit-name"
                  type="text"
                  value={newUnitName}
                  onChange={(e) => {
                    setNewUnitName(e.target.value);
                    if (assemblyFeedback) setAssemblyFeedback(null);
                  }}
                  placeholder="e.g. Strike Team Echo"
                  className="eoc-input !py-2.5 !px-3 !text-xs uppercase font-bold"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="cem-new-unit-class"
                  className="block text-slate-200 text-xs font-extrabold uppercase mb-1.5"
                >
                  Structural Class / Type
                </label>
                <select
                  id="cem-new-unit-class"
                  value={newUnitClass}
                  onChange={(e) => setNewUnitClass(e.target.value)}
                  className="eoc-input !py-2.5 !px-3 !text-xs font-bold cursor-pointer"
                >
                  {ICS_UNIT_CLASSES.map((group) => (
                    <optgroup key={group.category} label={group.category}>
                      {group.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-extrabold uppercase text-slate-200 mb-1.5 border-b border-[#2b3f66]/70 pb-1">
                  <span>Allocate Initial Assets</span>
                  {selectedAssetIds.length > 0 && (
                    <span className="text-[#FBBF24]">{selectedAssetIds.length} SELECTED</span>
                  )}
                </div>

                {resources.filter((r) => r.status === 'AVAILABLE').length === 0 ? (
                  <div className="text-slate-300 italic py-3 text-center cem-teams-subcard rounded-xl border-dashed text-xs">
                    No physical assets currently available in registry.
                  </div>
                ) : (
                  <div className="max-h-[150px] overflow-y-auto cem-teams-subcard rounded-xl p-2 space-y-1.5 custom-scroll text-xs">
                    {resources
                      .filter((r) => r.status === 'AVAILABLE')
                      .map((res) => {
                        let disabled = false;
                        let reason = '';

                        if (newUnitClass === 'STRIKE TEAM' && selectedAssetIds.length > 0) {
                          const first = resources.find((x) => x.id === selectedAssetIds[0]);
                          if (first && (first.kind !== res.kind || first.typing !== res.typing)) {
                            disabled = true;
                            reason = `NIMS Strike Team rule: must match ${first.kind} (${first.typing})`;
                          }
                        }

                        return (
                          <label
                            key={res.id}
                            className={`flex items-start gap-2.5 p-2 rounded-lg transition-colors select-none ${
                              disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:bg-[#1b2b4a]/60'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={disabled}
                              checked={selectedAssetIds.includes(res.id)}
                              onChange={() => {
                                setSelectedAssetIds((prev) =>
                                  prev.includes(res.id)
                                    ? prev.filter((id) => id !== res.id)
                                    : [...prev, res.id]
                                );
                              }}
                              className="accent-[#FBBF24] w-4 h-4 mt-0.5 rounded cursor-pointer"
                            />
                            <div className="leading-snug">
                              <span className="font-extrabold text-slate-100">[{res.id}]</span>{' '}
                              <span className="text-slate-200">
                                {res.kind} ({res.typing})
                              </span>
                              {reason && (
                                <span className="block text-[11px] text-red-300 font-bold mt-0.5">
                                  {reason}
                                </span>
                              )}
                            </div>
                          </label>
                        );
                      })}
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsAssemblyOpen(false);
                    setAssemblyFeedback(null);
                  }}
                  className="cem-teams-btn-secondary font-extrabold px-4 py-2.5 rounded-lg uppercase tracking-wide text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="cem-teams-btn-primary font-extrabold px-5 py-2.5 rounded-lg uppercase tracking-wide transition active:scale-95 text-xs cursor-pointer"
                >
                  Assemble Unit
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
