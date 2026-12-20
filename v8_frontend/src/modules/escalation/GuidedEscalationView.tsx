import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, TrendingUp, ShieldAlert } from 'lucide-react';
import { useLocalLedger } from '../../db/useLocalLedger';
import { localLedger } from '../../db/localLedger';
import { DEFAULT_EXERCISE_INCIDENT_ID, DEFAULT_LIVE_INCIDENT_ID } from '../../db/seedData';
import { useExercise } from '../../context/ExerciseContext';
import { usePosition } from '../../context/PositionContext';
import { getActiveOperatorSession } from '../../services/auth/rbac';
import {
  DEFAULT_PACE_COMMS,
  ESCALATION_STAGE_META,
  type ErtBriefingPacket,
  type EscalationStage,
  type IapBaseDraft,
  type IncidentActivationState,
  type PreIncidentAdvisory,
} from './types';
import { ErtBriefingPanel } from './ErtBriefingPanel';
import { IapBasePanel } from './IapBasePanel';
import { loadGoogleWorkspaceConfig } from '../../services/googleWorkspace/workspaceConfigStore';
import { loadStagedPreIncidentAdvisory } from '../watchOfficer/watchReportDraftStore';

const STAGES: EscalationStage[] = [
  'PRE_INCIDENT_WATCH',
  'SPOT_ERT_BRIEFING',
  'INCIDENT_ACTIVATION',
  'IAP_BASE',
];

export const GuidedEscalationView: React.FC = () => {
  const snapshot = useLocalLedger();
  const { exerciseFlag, isExerciseMode } = useExercise();
  const { activeIncidentId } = usePosition();
  const session = getActiveOperatorSession();

  const scopedIncidents = snapshot.incidents.filter((i) => i.is_exercise === exerciseFlag);
  const activeIncident =
    scopedIncidents.find((i) => i.id === activeIncidentId) ||
    scopedIncidents[0] ||
    snapshot.incidents.find((i) => i.id === (isExerciseMode ? DEFAULT_EXERCISE_INCIDENT_ID : DEFAULT_LIVE_INCIDENT_ID));

  const incidentId = activeIncident?.id || (isExerciseMode ? DEFAULT_EXERCISE_INCIDENT_ID : DEFAULT_LIVE_INCIDENT_ID);
  const incidentName = activeIncident?.name || 'Cascadia Watch Operations';
  const incidentNumber = activeIncident?.incident_number || 'CEM-0001';

  const [stage, setStage] = useState<EscalationStage>('PRE_INCIDENT_WATCH');
  const [statusNotice, setStatusNotice] = useState('');

  // Stage 1: Pre-Incident Watch / Advisory (auto-seeded if promoted from Gmail / Watch Signals)
  const [advisory, setAdvisory] = useState<PreIncidentAdvisory>(() => {
    const promoted = loadStagedPreIncidentAdvisory(exerciseFlag);
    return {
      areaZip: promoted?.areaZip || '98026',
      advisoryType: promoted?.advisoryType || 'NWS Wind Advisory',
      impactNotes:
        promoted?.impactNotes ||
        'Monitoring utility feeder stability and localized tree-fall reports.',
      standbyResourceIds: snapshot.resource_catalog.slice(0, 1).map((r) => r.id),
    };
  });

  // Stage 2: Spot Report & ERT Briefing Packet
  const [ertPacket, setErtPacket] = useState<ErtBriefingPacket>({
    whatSummary: `Initial Watch Spot Report (${advisory.areaZip}): ${advisory.advisoryType} — ${advisory.impactNotes}`,
    whoNotificationList: snapshot.personnel_roster.map((p) => `${p.full_name} (${p.ics_role})`),
    actionsChecklist: [
      { id: 'act-1', text: 'Verify local power outage counts and critical facility backup generators', done: false },
      { id: 'act-2', text: 'Confirm standby crew availability and P>A>C>E radio net check-in', done: false },
      { id: 'act-3', text: 'Issue leadership briefing summary and decide on EOC activation level', done: false },
    ],
    paceComms: { ...DEFAULT_PACE_COMMS },
    meetingSlotMinutes: 30,
    meetingStartIso: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    googleMeetUrl: loadGoogleWorkspaceConfig().defaultMeetUrl || 'https://meet.google.com/new',
    humanSignOffBy: session.actorId,
    humanSignOffConfirmed: false,
  });

  // Stage 3: Incident Report & EOC Activation
  const [activation, setActivation] = useState<IncidentActivationState>({
    eocActivationLevel: 'Partial Activation',
    sustainedTriggerNote: 'Sustained utility power outage exceeding 4 hours; generator deployment initiated.',
    activatedPersonnelIds: snapshot.personnel_roster.map((p) => p.id),
    deployedResourceIds: snapshot.resource_catalog.slice(0, 1).map((r) => r.id),
  });

  // Stage 4: IAP Base
  const [iap, setIap] = useState<IapBaseDraft>({
    operationalPeriod: 'OP-1 (Next 12 Hours)',
    objectives: [
      'Ensure life-safety monitoring and continuity of backup power for critical community facilities.',
      'Maintain verified Watch Center reporting and scheduled leadership briefings.',
    ],
    safetyMessage: 'Watch for downed power lines, generator exhaust ventilation, and wet roadway hazards.',
    planningCycleNotes: 'Planning meeting at T+2h; next Executive Situation Report due at operational period end.',
    paceComms: { ...DEFAULT_PACE_COMMS },
  });

  const appendEscalationLog = (summary: string, eventType: string) => {
    const log = localLedger.appendIncidentLog({
      tenant_id: localLedger.getTenantId(),
      incident_id: incidentId,
      is_exercise: exerciseFlag,
      summary,
      source_attribution: `Guided Escalation (${session.actorId})`,
      source_type: 'Human-Verified',
      verification_status: 'VERIFIED',
      verified_by: session.actorId,
      verified_at: new Date().toISOString(),
      is_aar_observation: 0,
      aar_category: null,
      is_protected_tribal_data: 0,
      actor_id: session.actorId,
    });
    localLedger.appendAudit({
      tenant_id: localLedger.getTenantId(),
      is_exercise: exerciseFlag,
      event_type: eventType,
      entity_table: 'incident_logs',
      entity_id: log.id,
      actor_id: session.actorId,
      source_type: 'Human-Verified',
      before_json: null,
      after_json: JSON.stringify({ stage, summary }),
    });
  };

  const handleStageStandbyAndAdvance = () => {
    appendEscalationLog(
      `[PRE-INCIDENT] ${advisory.advisoryType} (${advisory.areaZip}): ${advisory.impactNotes} · Standby resources staged: ${advisory.standbyResourceIds.length}`,
      'PRE_INCIDENT_STAGED'
    );
    setErtPacket((prev) => ({
      ...prev,
      whatSummary: `${advisory.advisoryType} (${advisory.areaZip}): ${advisory.impactNotes}`,
    }));
    setStage('SPOT_ERT_BRIEFING');
    setStatusNotice('Pre-Incident advisory logged and carried forward into Stage 2 (Spot Report & ERT Briefing).');
  };

  const handleRecordActivation = () => {
    appendEscalationLog(
      `[INCIDENT-ACTIVATION] EOC ${activation.eocActivationLevel}: ${activation.sustainedTriggerNote} · Activated personnel: ${activation.activatedPersonnelIds.length}, Deployed resources: ${activation.deployedResourceIds.length}`,
      'INCIDENT_ACTIVATION_RECORDED'
    );
    if (activeIncident) {
      localLedger.upsertIncident(
        {
          ...activeIncident,
          phase: 'READINESS_RESPONSE',
          status: 'ACTIVE',
          updated_at: new Date().toISOString(),
          version: activeIncident.version + 1,
        },
        session.actorId
      );
    }
    setIap((prev) => ({ ...prev, paceComms: { ...ertPacket.paceComms } }));
    setStage('IAP_BASE');
    setStatusNotice('Incident activation saved to local SQLite and seeded into Stage 4 (IAP Base).');
  };

  const toggleId = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  return (
    <div className="cem-workspace-container space-y-5">
      <header className="border-b border-zinc-800 pb-4">
        <h1 className="text-2xl font-black uppercase tracking-wider text-zinc-100 flex items-center gap-2.5">
          <TrendingUp size={26} className="text-[#E0A905] shrink-0" aria-hidden="true" />
          <span>Guided Incident Escalation &amp; IAP Base</span>
        </h1>
        <p className="text-sm text-slate-200 mt-1">
          Step-by-step progression from Pre-Incident Advisory to Spot Report &amp; ERT Briefing (P&gt;A&gt;C&gt;E), Incident Activation, and IAP Base — active mission: <strong>{incidentName}</strong>.
        </p>
      </header>

      {/* 4-Stage Visual Progression Bar */}
      <nav aria-label="Incident escalation stages" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {STAGES.map((st) => {
          const meta = ESCALATION_STAGE_META[st];
          const active = stage === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStage(st)}
              aria-current={active ? 'step' : undefined}
              className={`adaptive-card rounded-xl border text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-[#131B2F] border-[#FBBF24] shadow-[0_0_16px_rgba(251,191,36,0.2)]'
                  : 'bg-[#0b0f19] border-[#243454] hover:border-[#F59E0B]/70'
              }`}
            >
              <div className={`text-xs font-extrabold ${active ? 'text-[#FBBF24]' : 'text-slate-300'}`}>
                {meta.shortLabel}
              </div>
              <div className="text-xs text-slate-200 mt-1 leading-snug">{meta.description}</div>
            </button>
          );
        })}
      </nav>

      {statusNotice && (
        <div role="status" aria-live="polite" className="text-xs font-semibold px-3.5 py-2 rounded-lg bg-emerald-950/60 border border-emerald-700 text-emerald-200 flex items-center gap-1.5">
          <CheckCircle2 size={14} aria-hidden="true" />
          <span>{statusNotice}</span>
        </div>
      )}

      {/* Stage 1: Pre-Incident Watch & Standby */}
      {stage === 'PRE_INCIDENT_WATCH' && (
        <section aria-labelledby="stage1-heading" className="glass-card adaptive-card space-y-4">
          <h2 id="stage1-heading" className="text-lg font-extrabold text-[#FBBF24]">
            Stage 1: Pre-Incident Watch, Advisory &amp; Standby Resources
          </h2>
          <div className="cem-two-col-grid">
            <div className="space-y-1">
              <label htmlFor="adv-type" className="block text-xs font-bold text-slate-200">Advisory / Watch Signal</label>
              <input id="adv-type" value={advisory.advisoryType} onChange={(e) => setAdvisory({ ...advisory, advisoryType: e.target.value })} className="eoc-input adaptive-control" />
            </div>
            <div className="space-y-1">
              <label htmlFor="adv-zip" className="block text-xs font-bold text-slate-200">Affected ZIP / Jurisdiction Area</label>
              <input id="adv-zip" value={advisory.areaZip} onChange={(e) => setAdvisory({ ...advisory, areaZip: e.target.value })} placeholder="e.g., 98026" className="eoc-input adaptive-control" />
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="adv-notes" className="block text-xs font-bold text-slate-200">Local Impact / Outage &amp; Unit Notes</label>
            <textarea id="adv-notes" rows={3} value={advisory.impactNotes} onChange={(e) => setAdvisory({ ...advisory, impactNotes: e.target.value })} className="eoc-input" />
          </div>
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-200">Stage Standby Resources (from Resource Catalog)</div>
            <div className="flex flex-wrap gap-2">
              {snapshot.resource_catalog.map((res) => {
                const selected = advisory.standbyResourceIds.includes(res.id);
                return (
                  <button
                    key={res.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setAdvisory({ ...advisory, standbyResourceIds: toggleId(advisory.standbyResourceIds, res.id) })}
                    className={`adaptive-control px-3 py-1.5 rounded-md border text-xs font-bold cursor-pointer ${
                      selected ? 'bg-[#FBBF24] text-[#05070a] border-[#FBBF24]' : 'bg-[#0b0f19] text-slate-100 border-[#334873]'
                    }`}
                  >
                    {res.asset_tag} — {res.name}
                  </button>
                );
              })}
            </div>
          </div>
          <button type="button" onClick={handleStageStandbyAndAdvance} className="eoc-button-primary adaptive-control">
            <span>Log Standby Advisory &amp; Prepare Spot / ERT Briefing</span>
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </section>
      )}

      {/* Stage 2: Spot Report & ERT Briefing */}
      {stage === 'SPOT_ERT_BRIEFING' && (
        <ErtBriefingPanel
          packet={ertPacket}
          onChange={setErtPacket}
          incidentName={incidentName}
          isExerciseMode={isExerciseMode}
          personnel={snapshot.personnel_roster}
          onLogErtBriefing={(summary) => appendEscalationLog(summary, 'ERT_BRIEFING_PREPARED')}
          onAdvanceToIncident={() => setStage('INCIDENT_ACTIVATION')}
        />
      )}

      {/* Stage 3: Incident Report & EOC Activation */}
      {stage === 'INCIDENT_ACTIVATION' && (
        <section aria-labelledby="stage3-heading" className="glass-card adaptive-card space-y-4">
          <h2 id="stage3-heading" className="text-lg font-extrabold text-[#FBBF24] flex items-center gap-2">
            <ShieldAlert size={18} aria-hidden="true" />
            <span>Stage 3: Incident Report &amp; EOC Activation</span>
          </h2>
          <div className="cem-two-col-grid">
            <div className="space-y-1">
              <label htmlFor="eoc-level" className="block text-xs font-bold text-slate-200">EOC Activation Status</label>
              <select
                id="eoc-level"
                value={activation.eocActivationLevel}
                onChange={(e) => setActivation({ ...activation, eocActivationLevel: e.target.value as IncidentActivationState['eocActivationLevel'] })}
                className="eoc-input adaptive-control"
              >
                <option value="Monitoring">Monitoring (Steady Watch)</option>
                <option value="Partial Activation">Partial Activation</option>
                <option value="Full Activation">Full Activation</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="sustained-note" className="block text-xs font-bold text-slate-200">Escalation Trigger / Sustained Impact</label>
              <input id="sustained-note" value={activation.sustainedTriggerNote} onChange={(e) => setActivation({ ...activation, sustainedTriggerNote: e.target.value })} className="eoc-input adaptive-control" />
            </div>
          </div>

          <div className="cem-two-col-grid">
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-200">Activated Personnel</div>
              <div className="flex flex-wrap gap-2">
                {snapshot.personnel_roster.map((p) => {
                  const active = activation.activatedPersonnelIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setActivation({ ...activation, activatedPersonnelIds: toggleId(activation.activatedPersonnelIds, p.id) })}
                      className={`adaptive-control px-3 py-1.5 rounded-md border text-xs font-bold cursor-pointer ${
                        active ? 'bg-[#FBBF24] text-[#05070a] border-[#FBBF24]' : 'bg-[#0b0f19] text-slate-100 border-[#334873]'
                      }`}
                    >
                      {p.full_name} ({p.ics_role})
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-200">Deployed Resources (Generators, Comms, etc.)</div>
              <div className="flex flex-wrap gap-2">
                {snapshot.resource_catalog.map((r) => {
                  const deployed = activation.deployedResourceIds.includes(r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      aria-pressed={deployed}
                      onClick={() => setActivation({ ...activation, deployedResourceIds: toggleId(activation.deployedResourceIds, r.id) })}
                      className={`adaptive-control px-3 py-1.5 rounded-md border text-xs font-bold cursor-pointer ${
                        deployed ? 'bg-[#FBBF24] text-[#05070a] border-[#FBBF24]' : 'bg-[#0b0f19] text-slate-100 border-[#334873]'
                      }`}
                    >
                      {r.asset_tag} — {r.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <button type="button" onClick={handleRecordActivation} className="eoc-button-primary adaptive-control">
            <span>Record Incident Activation &amp; Seed IAP Base</span>
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </section>
      )}

      {/* Stage 4: IAP Base */}
      {stage === 'IAP_BASE' && (
        <IapBasePanel
          iap={iap}
          onChange={setIap}
          activation={activation}
          incidentName={incidentName}
          incidentNumber={incidentNumber}
          preparedBy={session.actorId}
          isExerciseMode={isExerciseMode}
          missions={snapshot.mission_assignments.filter((m) => m.is_exercise === exerciseFlag)}
          personnel={snapshot.personnel_roster}
          resources={snapshot.resource_catalog}
          onAuditIapExport={(mode) => appendEscalationLog(`[IAP-BASE] Exported IAP Base (${mode}) for ${iap.operationalPeriod}`, 'IAP_BASE_EXPORTED')}
        />
      )}
    </div>
  );
};
