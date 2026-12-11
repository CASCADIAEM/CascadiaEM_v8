import React from 'react';
import { Plus } from 'lucide-react';
import {
  formatSpotSequenceBadge,
  type ReportTypeSchemaData,
} from './reportOutputTemplates';
import type { WatchReportType } from './types';

interface ReportTypeSchemaFieldsProps {
  reportType: WatchReportType;
  schema: ReportTypeSchemaData;
  onChange: (updater: (prev: ReportTypeSchemaData) => ReportTypeSchemaData) => void;
}

export const ReportTypeSchemaFields: React.FC<ReportTypeSchemaFieldsProps> = ({
  reportType,
  schema,
  onChange,
}) => {
  if (reportType === 'SPOT_REPORT') {
    const seqBadge = formatSpotSequenceBadge(schema.spot.sequenceNumber);
    return (
      <div className="space-y-3 pt-1">
        <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-3 items-end">
          <div className="space-y-1">
            <label htmlFor="sr-seq" className="block text-xs font-bold text-slate-200">
              Spot Report Sequence ({seqBadge})
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="sr-seq"
                type="number"
                min={1}
                max={999}
                value={schema.spot.sequenceNumber}
                onChange={(e) => {
                  const val = Math.max(1, Number.parseInt(e.target.value, 10) || 1);
                  onChange((prev) => ({
                    ...prev,
                    spot: { ...prev.spot, sequenceNumber: val },
                  }));
                }}
                className="eoc-input adaptive-control text-xs font-bold w-20"
              />
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    spot: { ...prev.spot, sequenceNumber: prev.spot.sequenceNumber + 1 },
                  }))
                }
                title="Increment Spot Report Sequence Number"
                className="eoc-button adaptive-control px-2.5 py-1.5 text-xs"
              >
                <Plus size={13} aria-hidden="true" />
                <span>Next SR</span>
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="sr-window" className="block text-xs font-bold text-slate-200">
              Timing / Effective Window
            </label>
            <input
              id="sr-window"
              value={schema.spot.effectiveWindow}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  spot: { ...prev.spot, effectiveWindow: e.target.value },
                }))
              }
              placeholder="e.g., 2026-12-10 14:00–22:00 PT"
              className="eoc-input adaptive-control text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label htmlFor="sr-briefing" className="block text-xs font-bold text-slate-200">
              Briefing Summary / Current Situation
            </label>
            <textarea
              id="sr-briefing"
              rows={2}
              value={schema.spot.briefingSummary}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  spot: { ...prev.spot, briefingSummary: e.target.value },
                }))
              }
              placeholder="Time-sensitive situational summary..."
              className="eoc-input text-xs"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="sr-impacts" className="block text-xs font-bold text-slate-200">
              Known &amp; Projected Impacts
            </label>
            <textarea
              id="sr-impacts"
              rows={2}
              value={schema.spot.knownAndProjectedImpacts}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  spot: { ...prev.spot, knownAndProjectedImpacts: e.target.value },
                }))
              }
              placeholder="Utilities, roadways, critical facilities, community lifelines..."
              className="eoc-input text-xs"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="sr-actions" className="block text-xs font-bold text-slate-200">
              Potential Actions / Protective Measures
            </label>
            <textarea
              id="sr-actions"
              rows={2}
              value={schema.spot.potentialActions}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  spot: { ...prev.spot, potentialActions: e.target.value },
                }))
              }
              placeholder="Recommended protective measures, partner alerts, standby posture..."
              className="eoc-input text-xs"
            />
          </div>
        </div>
      </div>
    );
  }

  if (reportType === 'INCIDENT_REPORT') {
    return (
      <div className="space-y-3 pt-1">
        <div className="text-[11px] font-semibold text-slate-300 bg-[#111d35] border border-[#2c3e66] rounded-lg px-3 py-1.5">
          Standalone Operational Action Report — Carries forward Spot Report details and aligns with{' '}
          <strong className="text-[#FBBF24]">ICS-201 / ICS-202 / ICS-203</strong> (informs formal IAP inputs without replacing a full IAP).
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="ir-briefing" className="block text-xs font-bold text-slate-200">
              Situation Summary (Carried Forward · ICS-201)
            </label>
            <textarea
              id="ir-briefing"
              rows={2}
              value={schema.incident.briefingSummary}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  incident: { ...prev.incident, briefingSummary: e.target.value },
                }))
              }
              placeholder="Current incident scope, hazard status, and verified conditions..."
              className="eoc-input text-xs"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ir-impacts" className="block text-xs font-bold text-slate-200">
              Known &amp; Projected Impacts
            </label>
            <textarea
              id="ir-impacts"
              rows={2}
              value={schema.incident.knownAndProjectedImpacts}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  incident: { ...prev.incident, knownAndProjectedImpacts: e.target.value },
                }))
              }
              placeholder="Life-safety, infrastructure, shelter, and lifeline impacts..."
              className="eoc-input text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label htmlFor="ir-team" className="block text-xs font-bold text-slate-200">
              Team Standby / Activation
            </label>
            <textarea
              id="ir-team"
              rows={2}
              value={schema.incident.teamStandbyOrActivation}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  incident: { ...prev.incident, teamStandbyOrActivation: e.target.value },
                }))
              }
              className="eoc-input text-xs"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ir-facility" className="block text-xs font-bold text-slate-200">
              Facility &amp; Resource Staging
            </label>
            <textarea
              id="ir-facility"
              rows={2}
              value={schema.incident.facilityAndResourceStaging}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  incident: { ...prev.incident, facilityAndResourceStaging: e.target.value },
                }))
              }
              className="eoc-input text-xs"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ir-timelines" className="block text-xs font-bold text-slate-200">
              Reporting &amp; Staging Timelines
            </label>
            <textarea
              id="ir-timelines"
              rows={2}
              value={schema.incident.reportingAndStagingTimelines}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  incident: { ...prev.incident, reportingAndStagingTimelines: e.target.value },
                }))
              }
              className="eoc-input text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="ir-ics201" className="block text-xs font-bold text-slate-200">
              Initial Actions &amp; Operational Status (ICS-201)
            </label>
            <textarea
              id="ir-ics201"
              rows={2}
              value={schema.incident.ics201InitialActions}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  incident: { ...prev.incident, ics201InitialActions: e.target.value },
                }))
              }
              placeholder="Actions taken, notifications issued, initial resource assignments..."
              className="eoc-input text-xs"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ir-ics202-obj" className="block text-xs font-bold text-slate-200">
              Operational Objectives (ICS-202)
            </label>
            <textarea
              id="ir-ics202-obj"
              rows={2}
              value={schema.incident.ics202Objectives}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  incident: { ...prev.incident, ics202Objectives: e.target.value },
                }))
              }
              className="eoc-input text-xs"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ir-ics202-safety" className="block text-xs font-bold text-slate-200">
              Safety Message (ICS-202)
            </label>
            <input
              id="ir-ics202-safety"
              value={schema.incident.ics202SafetyMessage}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  incident: { ...prev.incident, ics202SafetyMessage: e.target.value },
                }))
              }
              className="eoc-input adaptive-control text-xs"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ir-ics203" className="block text-xs font-bold text-slate-200">
              Organization / Supervisory Assignments (ICS-203)
            </label>
            <input
              id="ir-ics203"
              value={schema.incident.ics203OrgAssignments}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  incident: { ...prev.incident, ics203OrgAssignments: e.target.value },
                }))
              }
              className="eoc-input adaptive-control text-xs"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="ir-iap-refs" className="block text-xs font-bold text-slate-200">
            Optional Planning / Resource References (IAP Input)
          </label>
          <input
            id="ir-iap-refs"
            value={schema.incident.iapInputReferences}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                incident: { ...prev.incident, iapInputReferences: e.target.value },
              }))
            }
            className="eoc-input adaptive-control text-xs"
          />
        </div>
      </div>
    );
  }

  if (reportType === 'INITIAL_OPERATING_REPORT') {
    return (
      <div className="space-y-3 pt-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="ior-posture" className="block text-xs font-bold text-slate-200">
              Activation Level / Posture
            </label>
            <input
              id="ior-posture"
              value={schema.ior.activationLevelPosture}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  ior: { ...prev.ior, activationLevelPosture: e.target.value },
                }))
              }
              className="eoc-input adaptive-control text-xs font-bold"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ior-reporting" className="block text-xs font-bold text-slate-200">
              Reporting Location, Date &amp; Time
            </label>
            <input
              id="ior-reporting"
              value={schema.ior.reportingLocationDateTime}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  ior: { ...prev.ior, reportingLocationDateTime: e.target.value },
                }))
              }
              className="eoc-input adaptive-control text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="ior-teams" className="block text-xs font-bold text-slate-200">
              Activated Teams / Personnel / Roles
            </label>
            <textarea
              id="ior-teams"
              rows={2}
              value={schema.ior.activatedTeamsPersonnelRoles}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  ior: { ...prev.ior, activatedTeamsPersonnelRoles: e.target.value },
                }))
              }
              className="eoc-input text-xs"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ior-assignments" className="block text-xs font-bold text-slate-200">
              Assignments
            </label>
            <textarea
              id="ior-assignments"
              rows={2}
              value={schema.ior.assignments}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  ior: { ...prev.ior, assignments: e.target.value },
                }))
              }
              className="eoc-input text-xs"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ior-safety" className="block text-xs font-bold text-slate-200">
              Safety Message
            </label>
            <textarea
              id="ior-safety"
              rows={2}
              value={schema.ior.safetyMessage}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  ior: { ...prev.ior, safetyMessage: e.target.value },
                }))
              }
              className="eoc-input text-xs"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ior-weather" className="block text-xs font-bold text-slate-200">
              Weather / Environmental Conditions
            </label>
            <textarea
              id="ior-weather"
              rows={2}
              value={schema.ior.weatherEnvironmentalConditions}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  ior: { ...prev.ior, weatherEnvironmentalConditions: e.target.value },
                }))
              }
              className="eoc-input text-xs"
            />
          </div>
        </div>
      </div>
    );
  }

  // DAILY_SA_REPORT (DSAR)
  return (
    <div className="space-y-3 pt-1">
      <div className="space-y-1">
        <label htmlFor="dsar-op-context" className="block text-xs font-bold text-slate-200">
          Operational Period Context
        </label>
        <input
          id="dsar-op-context"
          value={schema.dsar.operationalPeriodContext}
          onChange={(e) =>
            onChange((prev) => ({
              ...prev,
              dsar: { ...prev.dsar, operationalPeriodContext: e.target.value },
            }))
          }
          className="eoc-input adaptive-control text-xs"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <label htmlFor="dsar-summary" className="block text-xs font-bold text-slate-200">
            Active Monitoring / Response Summary
          </label>
          <textarea
            id="dsar-summary"
            rows={2}
            value={schema.dsar.activeMonitoringSummary}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                dsar: { ...prev.dsar, activeMonitoringSummary: e.target.value },
              }))
            }
            placeholder="Daily watch summary across active hazards, incidents, and partner feeds..."
            className="eoc-input text-xs"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="dsar-outlook" className="block text-xs font-bold text-slate-200">
            Weather &amp; Hazard Outlook
          </label>
          <textarea
            id="dsar-outlook"
            rows={2}
            value={schema.dsar.weatherAndHazardOutlook}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                dsar: { ...prev.dsar, weatherAndHazardOutlook: e.target.value },
              }))
            }
            className="eoc-input text-xs"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="dsar-turnover" className="block text-xs font-bold text-slate-200">
            Watch Turnover &amp; Priorities
          </label>
          <textarea
            id="dsar-turnover"
            rows={2}
            value={schema.dsar.watchTurnoverPriorities}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                dsar: { ...prev.dsar, watchTurnoverPriorities: e.target.value },
              }))
            }
            className="eoc-input text-xs"
          />
        </div>
      </div>
    </div>
  );
};
