import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Flame } from 'lucide-react';
import {
  WA_FIRE_WEATHER_ZONES,
  WILDLAND_DANGER_SPECS,
  getWildlandDangerSpec,
  type WildlandDangerLevel,
} from './wildlandFireDangerModel';

const DANGER_LEVELS: WildlandDangerLevel[] = [
  'LOW',
  'MODERATE',
  'HIGH',
  'VERY_HIGH',
  'EXTREME',
];

const DANGER_BADGE_STYLES: Record<WildlandDangerLevel, string> = {
  LOW: 'bg-emerald-100 text-emerald-950 border-emerald-500',
  MODERATE: 'bg-sky-100 text-sky-950 border-sky-500',
  HIGH: 'bg-amber-100 text-amber-950 border-amber-500',
  VERY_HIGH: 'bg-orange-100 text-orange-950 border-orange-600',
  EXTREME: 'bg-red-100 text-red-950 border-red-600',
};

export interface WildlandFireDangerCardProps {
  defaultOpen?: boolean;
  defaultLevel?: WildlandDangerLevel;
}

export const WildlandFireDangerCard: React.FC<WildlandFireDangerCardProps> = ({
  defaultOpen = false,
  defaultLevel = 'MODERATE',
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [dangerLevel, setDangerLevel] = useState<WildlandDangerLevel>(defaultLevel);
  const [zone, setZone] = useState<string>(WA_FIRE_WEATHER_ZONES[0]);

  const spec = getWildlandDangerSpec(dangerLevel);

  return (
    <section
      aria-label="Wildland Fire Danger Level"
      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1E36] text-slate-900 dark:text-slate-100 overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-slate-100 dark:bg-[#0B1628] border-b border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-2.5">
          <Flame className="w-5 h-5 text-[#E0A905]" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-bold tracking-tight">
              Wildland Fire Danger Level (NFDRS / WA DNR)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Seasonal Fire Weather Posture — Pairs with NIFC 90-Day GIS Layer
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-bold ${DANGER_BADGE_STYLES[dangerLevel]}`}
          >
            <span>{spec.nfdrsCode}</span>
            <span>•</span>
            <span>{spec.label}</span>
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
              <span>Fire Weather Zone</span>
              <select
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] text-sm font-normal"
              >
                {WA_FIRE_WEATHER_ZONES.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-bold">
              <span>Current Danger Rating</span>
              <select
                value={dangerLevel}
                onChange={(e) => setDangerLevel(e.target.value as WildlandDangerLevel)}
                className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] text-sm font-normal"
              >
                {DANGER_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {WILDLAND_DANGER_SPECS[lvl].nfdrsCode} — {WILDLAND_DANGER_SPECS[lvl].label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1628] border border-slate-200 dark:border-slate-700">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Fuel &amp; Spread Conditions ({zone.split(' (')[0]})
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-200 mt-1.5">{spec.summary}</p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-2">
              <strong>Burn Guidance:</strong> {spec.burnGuidance}
            </p>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1628] border border-slate-200 dark:border-slate-700">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Watch Desk Readiness Action
            </div>
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-1.5">
              {spec.watchDeskAction}
            </p>
          </div>
        </div>
      )}
    </section>
  );
};
