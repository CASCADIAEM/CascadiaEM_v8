import React, { useState } from 'react';
import { PlusCircle, ShieldAlert } from 'lucide-react';
import type { SourceType } from '../../db/types';

interface LogEntryComposerProps {
  onSubmit: (data: {
    summary: string;
    sourceAttribution: string;
    sourceType: SourceType;
    isProtectedTribalData: 0 | 1;
  }) => void;
  disabled?: boolean;
}

export const LogEntryComposer: React.FC<LogEntryComposerProps> = ({ onSubmit, disabled }) => {
  const [summary, setSummary] = useState('');
  const [sourceAttribution, setSourceAttribution] = useState('');
  const [sourceType, setSourceType] = useState<SourceType>('Human-Verified');
  const [isProtectedTribalData, setIsProtectedTribalData] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim() || !sourceAttribution.trim()) return;
    onSubmit({
      summary: summary.trim(),
      sourceAttribution: sourceAttribution.trim(),
      sourceType,
      isProtectedTribalData: isProtectedTribalData ? 1 : 0,
    });
    setSummary('');
    setSourceAttribution('');
    setIsProtectedTribalData(false);
  };

  return (
    <form onSubmit={handleSubmit} className="glass-card adaptive-card space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold text-[#f1f5f9]">
          Add Watch Center Log Entry
        </h2>
        <span className="text-xs font-semibold text-slate-300">Saved locally &amp; time-stamped</span>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="watch-log-summary" className="block text-xs font-bold uppercase tracking-wider text-zinc-200">
          Operational Observation / Report Summary
        </label>
        <textarea
          id="watch-log-summary"
          required
          rows={3}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Record verified observations or incoming field reports in plain NIMS language..."
          className="eoc-input resize-y"
        />
      </div>

      <div className="cem-two-col-grid">
        <div className="space-y-1.5">
          <label htmlFor="watch-log-source" className="block text-xs font-bold uppercase tracking-wider text-zinc-200">
            Source Attribution
          </label>
          <input
            id="watch-log-source"
            type="text"
            required
            value={sourceAttribution}
            onChange={(e) => setSourceAttribution(e.target.value)}
            placeholder="e.g., WA SEOC Watch Desk / County Public Works"
            className="eoc-input adaptive-control"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="watch-log-provenance" className="block text-xs font-bold uppercase tracking-wider text-zinc-200">
            Record Provenance
          </label>
          <select
            id="watch-log-provenance"
            value={sourceType}
            onChange={(e) => setSourceType(e.target.value as SourceType)}
            className="eoc-input adaptive-control"
          >
            <option value="Human-Verified">Human-Verified</option>
            <option value="AI-Drafted">AI-Drafted (Requires Watch Verification)</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <label htmlFor="watch-log-tribal-flag" className="inline-flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
          <input
            id="watch-log-tribal-flag"
            type="checkbox"
            checked={isProtectedTribalData}
            onChange={(e) => setIsProtectedTribalData(e.target.checked)}
            className="h-4 w-4 accent-[#e0a905]"
          />
          <ShieldAlert size={14} className="text-[#e0a905]" aria-hidden="true" />
          <span>Protected Tribal Cultural / Health / Sacred-Site Data (Auto-Redacted on Shared COP)</span>
        </label>

        <button
          type="submit"
          disabled={disabled}
          className="eoc-button-primary adaptive-control"
        >
          <PlusCircle size={16} aria-hidden="true" />
          <span>Append Watch Log</span>
        </button>
      </div>
    </form>
  );
};
