import React, { useEffect, useMemo, useState } from 'react';
import { ClipboardList, Download, Flag, Plus, Printer, Search, ShieldCheck } from 'lucide-react';
import {
  appendIcs214Entry,
  createIcs214Entry,
  filterIcs214Entries,
  formatIcs214ExportText,
  getCurrentPacificTime24h,
  loadIcs214Entries,
  type Ics214LogEntry,
} from './ics214Store';
import { useExerciseMode } from '../../context/ExerciseModeContext';

export interface Ics214ActivityLogViewProps {
  isExerciseMode?: boolean;
  defaultPosition?: string;
}

const STANDARD_POSITIONS = [
  'WATCH-DESK',
  'EOC-MANAGER',
  'OPERATIONS',
  'PLANNING',
  'LOGISTICS',
  'FINANCE',
  'PIO',
  'LIAISON',
];

export const Ics214ActivityLogView: React.FC<Ics214ActivityLogViewProps> = ({
  isExerciseMode: exerciseProp,
  defaultPosition = 'WATCH-DESK',
}) => {
  const { isExerciseMode: globalExercise } = useExerciseMode();
  const isExerciseMode = exerciseProp ?? globalExercise;
  const [entries, setEntries] = useState<Ics214LogEntry[]>(() =>
    loadIcs214Entries(isExerciseMode),
  );
  const [time24h, setTime24h] = useState<string>(() => getCurrentPacificTime24h());
  const [narrative, setNarrative] = useState('');
  const [sourcePosition, setSourcePosition] = useState(defaultPosition);
  const [aarFlag, setAarFlag] = useState(false);

  const [incidentName, setIncidentName] = useState('Steady State / Watch Operations');
  const [operationalPeriod, setOperationalPeriod] = useState('Current Shift (PST)');
  const [preparedBy, setPreparedBy] = useState(defaultPosition);

  const [searchQuery, setSearchQuery] = useState('');
  const [onlyAar, setOnlyAar] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    setEntries(loadIcs214Entries(isExerciseMode));
  }, [isExerciseMode]);

  const filteredEntries = useMemo(
    () => filterIcs214Entries(entries, searchQuery, onlyAar),
    [entries, searchQuery, onlyAar],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!narrative.trim()) return;

    const newEntry = createIcs214Entry({
      time24h,
      narrative,
      sourcePosition,
      actorId: preparedBy || sourcePosition,
      sourceType: 'Human-Verified',
      aarFlag,
      isExercise: isExerciseMode,
    });

    const updated = appendIcs214Entry(isExerciseMode, newEntry);
    setEntries(updated);
    setNarrative('');
    setAarFlag(false);
    setTime24h(getCurrentPacificTime24h());
    setStatusMessage(`Logged entry at ${newEntry.time24h} (${newEntry.sourcePosition}).`);
  };

  const handleExportText = () => {
    const text = formatIcs214ExportText(
      {
        incidentName,
        operationalPeriod,
        unitName: sourcePosition,
        preparedBy,
      },
      filteredEntries,
      isExerciseMode,
    );
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${isExerciseMode ? 'EXERCISE_' : ''}ICS-214_Activity_Log.txt`;
    link.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Exported ICS-214 Activity Log text file.');
  };

  return (
    <section
      aria-label="ICS Form 214 Chronological Activity Log"
      className="flex flex-col gap-4 p-4 sm:p-6 bg-slate-50 dark:bg-[#0B1628] text-slate-900 dark:text-slate-100 rounded-xl border border-slate-200 dark:border-slate-700"
    >
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-700 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-[#0F2442] text-[#E0A905] border border-[#E0A905]/40">
            <ClipboardList className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              ICS Form 214 — Local-First Append-Only Ledger
            </p>
            <h1 className="text-lg font-bold tracking-tight">
              Chronological Activity Log
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isExerciseMode && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold bg-amber-100 text-amber-950 border border-amber-500">
              EXERCISE MODE — ISOLATED LEDGER
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-200 border border-emerald-400/50">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Local SQLite / Offline Ready
          </span>
          <button
            type="button"
            onClick={handleExportText}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-white dark:bg-[#13233E] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 hover:border-[#E0A905]"
            title="Export ICS-214 Activity Log as text"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Export Log
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-[#0F2442] text-[#E0A905] border border-[#E0A905]/60 hover:bg-[#17335C]"
            title="Print ICS-214 Activity Log"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            Print ICS-214
          </button>
        </div>
      </header>

      {/* ICS-214 Metadata Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <label className="flex flex-col gap-1 text-xs font-bold">
          <span>1. Incident Name</span>
          <input
            type="text"
            value={incidentName}
            onChange={(e) => setIncidentName(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#13233E] text-sm font-normal"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold">
          <span>2. Operational Period</span>
          <input
            type="text"
            value={operationalPeriod}
            onChange={(e) => setOperationalPeriod(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#13233E] text-sm font-normal"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold">
          <span>3. Prepared By / Duty Position</span>
          <input
            type="text"
            value={preparedBy}
            onChange={(e) => setPreparedBy(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#13233E] text-sm font-normal"
          />
        </label>
      </div>

      {/* Quick Entry Form */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-end p-3.5 rounded-xl bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700"
      >
        <label className="flex flex-col gap-1 w-full lg:w-28 text-xs font-bold">
          <span>Time (24h)</span>
          <input
            type="text"
            value={time24h}
            onChange={(e) => setTime24h(e.target.value)}
            placeholder="HH:MM"
            required
            className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] font-mono text-sm"
          />
        </label>

        <label className="flex flex-col gap-1 w-full lg:w-44 text-xs font-bold">
          <span>Source Position</span>
          <select
            value={sourcePosition}
            onChange={(e) => setSourcePosition(e.target.value)}
            className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] text-sm"
          >
            {STANDARD_POSITIONS.map((pos) => (
              <option key={pos} value={pos}>
                {pos}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 flex-1 text-xs font-bold">
          <span>Operational Activity / Notable Event</span>
          <input
            type="text"
            value={narrative}
            onChange={(e) => setNarrative(e.target.value)}
            placeholder="Enter plain-language operational log entry..."
            required
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] text-sm font-normal"
          />
        </label>

        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-bold cursor-pointer select-none">
          <input
            type="checkbox"
            checked={aarFlag}
            onChange={(e) => setAarFlag(e.target.checked)}
            className="w-4 h-4 accent-[#E0A905]"
          />
          <Flag className="w-3.5 h-3.5 text-amber-600 dark:text-[#E0A905]" aria-hidden="true" />
          <span>[AAR-OBSERVATION]</span>
        </label>

        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider bg-[#E0A905] text-[#0B1628] hover:bg-amber-400 transition-colors min-h-[38px]"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Commit Entry
        </button>
      </form>

      {statusMessage && (
        <p role="status" className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          {statusMessage}
        </p>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter activity log by keyword, position, or time..."
            aria-label="Filter activity log"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#13233E] text-sm"
          />
        </div>

        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={onlyAar}
              onChange={(e) => setOnlyAar(e.target.checked)}
              className="w-4 h-4 accent-[#E0A905]"
            />
            <span>AAR Observations Only</span>
          </label>
          <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-slate-200 dark:bg-[#13233E]">
            {filteredEntries.length} {filteredEntries.length === 1 ? 'Entry' : 'Entries'}
          </span>
        </div>
      </div>

      {/* Chronological Ledger Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101F38]">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-100 dark:bg-[#0B1628] border-b border-slate-200 dark:border-slate-700 text-xs uppercase tracking-wider">
              <th scope="col" className="py-3 px-4 w-28 font-bold">
                Time (24h)
              </th>
              <th scope="col" className="py-3 px-4 font-bold">
                Operational Activity Narrative
              </th>
              <th scope="col" className="py-3 px-4 w-56 text-right font-bold">
                Position &amp; Provenance
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
            {filteredEntries.length === 0 ? (
              <tr>
                <td
                  colSpan={3}
                  className="py-8 px-4 text-center text-sm text-slate-600 dark:text-slate-300"
                >
                  No activity log entries recorded yet. Add an entry above to begin the ICS-214 ledger.
                </td>
              </tr>
            ) : (
              filteredEntries.map((entry) => (
                <tr
                  key={entry.id}
                  className="hover:bg-slate-50 dark:hover:bg-[#162947] transition-colors"
                >
                  <td className="py-3 px-4 font-mono font-bold whitespace-nowrap align-top">
                    {entry.time24h}
                  </td>
                  <td className="py-3 px-4 align-top">
                    {entry.aarFlag && (
                      <span className="inline-flex items-center gap-1 mr-2 px-2 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-950 border border-amber-400">
                        [AAR-OBSERVATION]
                      </span>
                    )}
                    <span>{entry.narrative}</span>
                  </td>
                  <td className="py-3 px-4 text-right align-top whitespace-nowrap">
                    <div className="font-mono text-xs font-bold">{entry.sourcePosition}</div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300">
                      {entry.sourceType}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
