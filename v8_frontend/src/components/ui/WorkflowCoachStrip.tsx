import React, { useId, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Compass, Info } from 'lucide-react';
import type { WorkflowCoachTip } from '../../modules/watchOfficer/reportAutoPopulate';

interface WorkflowCoachStripProps {
  title?: string;
  tips: WorkflowCoachTip[];
  defaultCollapsed?: boolean;
  className?: string;
}

/**
 * Concise, plain-language NIMS workflow coaching strip.
 * Non-color-only status labels + icons, keyboard-focusable collapse toggle,
 * hover tooltips, and WCAG 2.1 AA contrast across Dark and Light modes.
 */
export const WorkflowCoachStrip: React.FC<WorkflowCoachStripProps> = ({
  title = 'Workflow Coach',
  tips,
  defaultCollapsed = false,
  className = '',
}) => {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const bodyId = useId();

  if (!tips || tips.length === 0) return null;

  const warningCount = tips.filter((t) => t.tone === 'warning').length;

  return (
    <section
      aria-label={title}
      data-workflow-coach
      className={`rounded-lg bg-[#0d182e] border border-[#2e4570] overflow-hidden ${className}`}
    >
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        aria-expanded={!collapsed}
        aria-controls={bodyId}
        title={
          collapsed
            ? `Expand ${title} (${tips.length} prompt${tips.length === 1 ? '' : 's'})`
            : `Collapse ${title}`
        }
        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs font-extrabold text-slate-100 hover:bg-[#162544] border-0 bg-transparent cursor-pointer transition-colors"
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <Compass size={14} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
          <span className="uppercase tracking-wide text-[#FBBF24]">{title}</span>
          <span className="text-[11px] font-semibold text-slate-300 truncate">
            {warningCount > 0
              ? `${warningCount} review check${warningCount === 1 ? '' : 's'} recommended`
              : `${tips.length} operational check${tips.length === 1 ? '' : 's'}`}
          </span>
        </span>
        {collapsed ? (
          <ChevronDown size={15} className="text-slate-300 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronUp size={15} className="text-slate-300 shrink-0" aria-hidden="true" />
        )}
      </button>

      {!collapsed && (
        <ul
          id={bodyId}
          role="list"
          className="border-t border-[#243454] divide-y divide-[#243454]/70 m-0 p-0 list-none"
        >
          {tips.map((tip) => (
            <li
              key={tip.id}
              title={tip.tooltip}
              className="px-3 py-2 flex items-start gap-2 text-xs leading-snug"
            >
              {tip.tone === 'warning' ? (
                <AlertTriangle
                  size={14}
                  className="text-[#FBBF24] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : tip.tone === 'ready' ? (
                <CheckCircle2
                  size={14}
                  className="text-emerald-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <Info size={14} className="text-sky-300 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <span
                    className={`text-[10px] font-black uppercase tracking-wider ${
                      tip.tone === 'warning'
                        ? 'text-[#FBBF24]'
                        : tip.tone === 'ready'
                          ? 'text-emerald-300'
                          : 'text-sky-300'
                    }`}
                  >
                    {tip.badge}
                  </span>
                  <span className="font-bold text-slate-100">{tip.label}</span>
                </div>
                <p className="text-[11px] text-slate-300 m-0">{tip.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
