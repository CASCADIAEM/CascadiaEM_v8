import React, { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Waves } from 'lucide-react';
import {
  CASCADIA_TSUNAMI_ZONES,
  TSUNAMI_ALERT_GUIDANCE,
  formatArrivalWindow,
  getTsunamiZoneById,
  type TsunamiAlertLevel,
} from './tsunamiAwarenessModel';

const ALERT_LEVELS: TsunamiAlertLevel[] = ['INFORMATION', 'WATCH', 'ADVISORY', 'WARNING'];

const ALERT_BADGE_STYLES: Record<TsunamiAlertLevel, string> = {
  INFORMATION: 'bg-slate-200 text-slate-900 border-slate-400',
  WATCH: 'bg-sky-100 text-sky-950 border-sky-500',
  ADVISORY: 'bg-amber-100 text-amber-950 border-amber-500',
  WARNING: 'bg-red-100 text-red-950 border-red-600',
};

export interface TsunamiSituationalAwarenessCardProps {
  defaultOpen?: boolean;
  defaultZoneId?: string;
}

export const TsunamiSituationalAwarenessCard: React.FC<TsunamiSituationalAwarenessCardProps> = ({
  defaultOpen = false,
  defaultZoneId = 'edmonds',
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [selectedZoneId, setSelectedZoneId] = useState(defaultZoneId);
  const [alertLevel, setAlertLevel] = useState<TsunamiAlertLevel>('INFORMATION');

  const zone = getTsunamiZoneById(selectedZoneId);
  const guidance = TSUNAMI_ALERT_GUIDANCE[alertLevel];

  return (
    <section
      aria-label="Tsunami Situational Awareness"
      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1E36] text-slate-900 dark:text-slate-100 overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-slate-100 dark:bg-[#0B1628] border-b border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-2.5">
          <Waves className="w-5 h-5 text-[#E0A905]" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-bold tracking-tight">
              Tsunami Situational Awareness (Cascadia / Puget Sound)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              NTWC Alert Posture &amp; CSZ First-Wave Arrival Reference
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-bold ${ALERT_BADGE_STYLES[alertLevel]}`}
          >
            {alertLevel === 'WARNING' && <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />}
            {guidance.label}
          </span>
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#13233E] hover:border-[#E0A905]"
          >
            {isOpen ? (
              <>
                Hide <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              </>
            ) : (
              <>
                Show <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-xs font-bold">
              <span>Coastal Reference Zone</span>
              <select
                value={selectedZoneId}
                onChange={(e) => setSelectedZoneId(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] text-sm font-normal"
              >
                {CASCADIA_TSUNAMI_ZONES.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name} ({z.region})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-bold">
              <span>NTWC Alert Posture (Briefing / Readiness)</span>
              <select
                value={alertLevel}
                onChange={(e) => setAlertLevel(e.target.value as TsunamiAlertLevel)}
                className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] text-sm font-normal"
              >
                {ALERT_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {TSUNAMI_ALERT_GUIDANCE[lvl].label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1628] border border-slate-200 dark:border-slate-700">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Estimated CSZ First-Wave Arrival
            </div>
            <div className="text-base font-bold font-mono text-[#0F2442] dark:text-[#E0A905] mt-1">
              {formatArrivalWindow(zone)}
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 mt-2">
              <strong>Evacuation Guidance:</strong> {zone.evacuationGuidance}
            </p>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1628] border border-slate-200 dark:border-slate-700">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Protective Action ({guidance.label})
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-200 mt-1">{guidance.summary}</p>
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-2">
              {guidance.action}
            </p>
          </div>
        </div>
      )}
    </section>
  );
};
