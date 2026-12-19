import React from 'react';
import { Building2, CloudSun, RefreshCw } from 'lucide-react';
import type { ReportTypeSchemaData } from './reportOutputTemplates';
import type { WatchReportType } from './types';

interface ReportTypeSchemaFieldsProps {
  reportType: WatchReportType;
  schema: ReportTypeSchemaData;
  onChange: (updater: (prev: ReportTypeSchemaData) => ReportTypeSchemaData) => void;
  onRefreshDsarWeather?: () => void;
  isRefreshingDsarWeather?: boolean;
  onInsertDsarReadiness?: () => void;
  dsarWeatherFreshness?: string;
  dsarReadinessFreshness?: string;
}

export const ReportTypeSchemaFields: React.FC<ReportTypeSchemaFieldsProps> = ({
  reportType,
  schema,
  onChange,
  onRefreshDsarWeather,
  isRefreshingDsarWeather = false,
  onInsertDsarReadiness,
  dsarWeatherFreshness,
  dsarReadinessFreshness,
}) => {
  if (reportType === 'SPOT_REPORT') {
    return (
      <div className="space-y-3.5 pt-1">
        <div className="space-y-1.5">
          <label htmlFor="sr-window" className="block text-sm font-bold text-slate-200">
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
            className="eoc-input adaptive-control text-base"
          />
        </div>

        <div className="grid grid-cols-1 gap-3.5">
          <div className="space-y-1.5">
            <label htmlFor="sr-briefing" className="block text-sm font-bold text-slate-200">
              Briefing Summary / Current Situation
            </label>
            <textarea
              id="sr-briefing"
              rows={3}
              value={schema.spot.briefingSummary}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  spot: { ...prev.spot, briefingSummary: e.target.value },
                }))
              }
              placeholder="Time-sensitive situational summary..."
              className="eoc-input text-base leading-relaxed"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sr-impacts" className="block text-sm font-bold text-slate-200">
              Known &amp; Projected Impacts
            </label>
            <textarea
              id="sr-impacts"
              rows={3}
              value={schema.spot.knownAndProjectedImpacts}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  spot: { ...prev.spot, knownAndProjectedImpacts: e.target.value },
                }))
              }
              placeholder="Utilities, roadways, critical facilities, community lifelines..."
              className="eoc-input text-base leading-relaxed"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sr-actions" className="block text-sm font-bold text-slate-200">
              Potential Actions / Protective Measures
            </label>
            <textarea
              id="sr-actions"
              rows={3}
              value={schema.spot.potentialActions}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  spot: { ...prev.spot, potentialActions: e.target.value },
                }))
              }
              placeholder="Recommended protective measures, partner alerts, standby posture..."
              className="eoc-input text-base leading-relaxed"
            />
          </div>
        </div>
      </div>
    );
  }

  if (reportType === 'INCIDENT_REPORT') {
    return (
      <div className="space-y-3.5 pt-1">
        <div className="text-xs font-semibold text-slate-200 bg-[#111d35] border border-[#2c3e66] rounded-lg px-3.5 py-2">
          Standalone Operational Action Report — Carries forward Spot Report details and aligns with{' '}
          <strong className="text-[#FBBF24]">ICS-201 / ICS-202 / ICS-203</strong> (informs formal IAP inputs without replacing a full IAP).
        </div>

        <div className="grid grid-cols-1 gap-3.5">
          <div className="space-y-1.5">
            <label htmlFor="ir-briefing" className="block text-sm font-bold text-slate-200">
              Situation Summary (Carried Forward · ICS-201)
            </label>
            <textarea
              id="ir-briefing"
              rows={3}
              value={schema.incident.briefingSummary}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  incident: { ...prev.incident, briefingSummary: e.target.value },
                }))
              }
              placeholder="Current incident scope, hazard status, and verified conditions..."
              className="eoc-input text-base leading-relaxed"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ir-impacts" className="block text-sm font-bold text-slate-200">
              Known &amp; Projected Impacts
            </label>
            <textarea
              id="ir-impacts"
              rows={3}
              value={schema.incident.knownAndProjectedImpacts}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  incident: { ...prev.incident, knownAndProjectedImpacts: e.target.value },
                }))
              }
              placeholder="Life-safety, infrastructure, shelter, and lifeline impacts..."
              className="eoc-input text-base leading-relaxed"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5">
          <div className="space-y-1.5">
            <label htmlFor="ir-team" className="block text-sm font-bold text-slate-200">
              Team Standby / Activation
            </label>
            <textarea
              id="ir-team"
              rows={3}
              value={schema.incident.teamStandbyOrActivation}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  incident: { ...prev.incident, teamStandbyOrActivation: e.target.value },
                }))
              }
              className="eoc-input text-base leading-relaxed"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ir-facility" className="block text-sm font-bold text-slate-200">
              Facility &amp; Resource Staging
            </label>
            <textarea
              id="ir-facility"
              rows={3}
              value={schema.incident.facilityAndResourceStaging}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  incident: { ...prev.incident, facilityAndResourceStaging: e.target.value },
                }))
              }
              className="eoc-input text-base leading-relaxed"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ir-timelines" className="block text-sm font-bold text-slate-200">
              Reporting &amp; Staging Timelines
            </label>
            <textarea
              id="ir-timelines"
              rows={3}
              value={schema.incident.reportingAndStagingTimelines}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  incident: { ...prev.incident, reportingAndStagingTimelines: e.target.value },
                }))
              }
              className="eoc-input text-base leading-relaxed"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5">
          <div className="space-y-1.5">
            <label htmlFor="ir-ics201" className="block text-sm font-bold text-slate-200">
              Initial Actions &amp; Operational Status (ICS-201)
            </label>
            <textarea
              id="ir-ics201"
              rows={3}
              value={schema.incident.ics201InitialActions}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  incident: { ...prev.incident, ics201InitialActions: e.target.value },
                }))
              }
              placeholder="Actions taken, notifications issued, initial resource assignments..."
              className="eoc-input text-base leading-relaxed"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ir-ics202-obj" className="block text-sm font-bold text-slate-200">
              Operational Objectives (ICS-202)
            </label>
            <textarea
              id="ir-ics202-obj"
              rows={3}
              value={schema.incident.ics202Objectives}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  incident: { ...prev.incident, ics202Objectives: e.target.value },
                }))
              }
              className="eoc-input text-base leading-relaxed"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ir-ics202-safety" className="block text-sm font-bold text-slate-200">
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
              className="eoc-input adaptive-control text-base"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ir-ics203" className="block text-sm font-bold text-slate-200">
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
              className="eoc-input adaptive-control text-base"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="ir-iap-refs" className="block text-sm font-bold text-slate-200">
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
            className="eoc-input adaptive-control text-base"
          />
        </div>
      </div>
    );
  }

  if (reportType === 'INITIAL_OPERATING_REPORT') {
    return (
      <div className="space-y-3.5 pt-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="ior-posture" className="block text-sm font-bold text-slate-200">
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
              className="eoc-input adaptive-control text-base font-bold"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ior-reporting" className="block text-sm font-bold text-slate-200">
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
              className="eoc-input adaptive-control text-base"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5">
          <div className="space-y-1.5">
            <label htmlFor="ior-teams" className="block text-sm font-bold text-slate-200">
              Activated Teams / Personnel / Roles
            </label>
            <textarea
              id="ior-teams"
              rows={3}
              value={schema.ior.activatedTeamsPersonnelRoles}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  ior: { ...prev.ior, activatedTeamsPersonnelRoles: e.target.value },
                }))
              }
              className="eoc-input text-base leading-relaxed"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ior-assignments" className="block text-sm font-bold text-slate-200">
              Assignments
            </label>
            <textarea
              id="ior-assignments"
              rows={3}
              value={schema.ior.assignments}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  ior: { ...prev.ior, assignments: e.target.value },
                }))
              }
              className="eoc-input text-base leading-relaxed"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ior-safety" className="block text-sm font-bold text-slate-200">
              Safety Message
            </label>
            <textarea
              id="ior-safety"
              rows={3}
              value={schema.ior.safetyMessage}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  ior: { ...prev.ior, safetyMessage: e.target.value },
                }))
              }
              className="eoc-input text-base leading-relaxed"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ior-weather" className="block text-sm font-bold text-slate-200">
              Weather / Environmental Conditions
            </label>
            <textarea
              id="ior-weather"
              rows={3}
              value={schema.ior.weatherEnvironmentalConditions}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  ior: { ...prev.ior, weatherEnvironmentalConditions: e.target.value },
                }))
              }
              className="eoc-input text-base leading-relaxed"
            />
          </div>
        </div>
      </div>
    );
  }

  // DAILY_SA_REPORT (DSAR)
  return (
    <div className="space-y-3.5 pt-1">
      <div className="space-y-1.5">
        <label htmlFor="dsar-op-context" className="block text-sm font-bold text-slate-200">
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
          className="eoc-input adaptive-control text-base"
        />
      </div>

      <div className="grid grid-cols-1 gap-3.5">
        <div className="space-y-1.5">
          <label htmlFor="dsar-summary" className="block text-sm font-bold text-slate-200">
            Active Monitoring / Response Summary
          </label>
          <textarea
            id="dsar-summary"
            rows={4}
            value={schema.dsar.activeMonitoringSummary}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                dsar: { ...prev.dsar, activeMonitoringSummary: e.target.value },
              }))
            }
            placeholder="Daily watch summary across active hazards, incidents, and partner feeds..."
            className="eoc-input text-base leading-relaxed"
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="dsar-outlook" className="block text-sm font-bold text-slate-200">
              Weather &amp; Hazard Outlook
            </label>
            <div className="flex items-center gap-2">
              {dsarWeatherFreshness && (
                <span className="text-xs font-semibold text-slate-300">
                  {dsarWeatherFreshness}
                </span>
              )}
              {onRefreshDsarWeather && (
                <button
                  type="button"
                  onClick={onRefreshDsarWeather}
                  disabled={isRefreshingDsarWeather}
                  title="Pull current NWS weather alerts, USGS regional seismic activity, and local Watch Desk signals into the DSAR outlook without clearing your existing entries"
                  aria-label="Refresh Weather and Hazard Outlook"
                  className="eoc-button px-2.5 py-1 text-xs font-extrabold inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                >
                  {isRefreshingDsarWeather ? (
                    <RefreshCw size={13} className="animate-spin text-[#FBBF24]" aria-hidden="true" />
                  ) : (
                    <CloudSun size={13} className="text-[#FBBF24]" aria-hidden="true" />
                  )}
                  <span>{isRefreshingDsarWeather ? 'Refreshing...' : 'Refresh Outlook'}</span>
                </button>
              )}
            </div>
          </div>
          <textarea
            id="dsar-outlook"
            rows={4}
            value={schema.dsar.weatherAndHazardOutlook}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                dsar: { ...prev.dsar, weatherAndHazardOutlook: e.target.value },
              }))
            }
            className="eoc-input text-base leading-relaxed"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="dsar-readiness" className="block text-sm font-bold text-slate-200">
              Readiness Summary (Teams, Facilities &amp; Resources)
            </label>
            <div className="flex items-center gap-2">
              {dsarReadinessFreshness && schema.dsar.readinessSummary && (
                <span className="text-xs font-semibold text-slate-300">
                  {dsarReadinessFreshness}
                </span>
              )}
              {onInsertDsarReadiness && (
                <button
                  type="button"
                  onClick={onInsertDsarReadiness}
                  title="Insert a current readiness snapshot covering operational teams/units, facilities posture, personnel, and available resources without altering existing entries"
                  aria-label="Insert Readiness Summary into DSAR"
                  className="eoc-button px-2.5 py-1 text-xs font-extrabold inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                >
                  <Building2 size={13} className="text-[#FBBF24]" aria-hidden="true" />
                  <span>Insert Readiness Summary</span>
                </button>
              )}
            </div>
          </div>
          <textarea
            id="dsar-readiness"
            rows={4}
            value={schema.dsar.readinessSummary || ''}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                dsar: { ...prev.dsar, readinessSummary: e.target.value },
              }))
            }
            placeholder="Operational units deployed/staging, facility posture, available equipment & personnel readiness..."
            className="eoc-input text-base leading-relaxed"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="dsar-turnover" className="block text-sm font-bold text-slate-200">
            Watch Turnover &amp; Priorities
          </label>
          <textarea
            id="dsar-turnover"
            rows={4}
            value={schema.dsar.watchTurnoverPriorities}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                dsar: { ...prev.dsar, watchTurnoverPriorities: e.target.value },
              }))
            }
            className="eoc-input text-base leading-relaxed"
          />
        </div>
      </div>
    </div>
  );
};
