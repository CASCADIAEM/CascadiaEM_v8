import React, { useState } from 'react';
import {
  Archive,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CopyPlus,
  FilePlus2,
  FolderOpen,
  Lock,
  Printer,
  Save,
  Trash2,
} from 'lucide-react';
import { WATCH_REPORT_LABELS } from './types';
import { formatReportDateTime24h } from './ics201ReportModel';
import type { PersistedReportSnapshot } from './watchReportPersistenceStore';

interface ReportDraftsAndArchiveDrawerProps {
  isExerciseMode: boolean;
  activeDraftId: string | null;
  lastAutoSavedIso: string | null;
  savedDrafts: PersistedReportSnapshot[];
  publishedReports: PersistedReportSnapshot[];
  onSaveDraft: () => void;
  onNewBlankReport: () => void;
  onResumeDraft: (draft: PersistedReportSnapshot) => void;
  onDeleteDraft: (snapshotId: string) => void;
  onCreateUpdateFromPublished: (published: PersistedReportSnapshot) => void;
  onReprintPublished: (published: PersistedReportSnapshot) => void;
}

export const ReportDraftsAndArchiveDrawer: React.FC<ReportDraftsAndArchiveDrawerProps> = ({
  isExerciseMode,
  activeDraftId,
  lastAutoSavedIso,
  savedDrafts,
  publishedReports,
  onSaveDraft,
  onNewBlankReport,
  onResumeDraft,
  onDeleteDraft,
  onCreateUpdateFromPublished,
  onReprintPublished,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'DRAFTS' | 'PUBLISHED'>('DRAFTS');

  const autoSavedDisplay = lastAutoSavedIso
    ? new Date(lastAutoSavedIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <section
      aria-label="Report drafts and published archive"
      className="cem-teams-surface rounded-xl px-3.5 py-2.5 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-300"
            title="Your current report automatically saves locally as you type so navigating away will not lose your work"
          >
            <CheckCircle2 size={14} aria-hidden="true" />
            <span>
              {autoSavedDisplay ? `Auto-saved ${autoSavedDisplay}` : 'Auto-save active'}
            </span>
          </span>
          {activeDraftId && (
            <span className="px-2 py-0.5 rounded bg-[#162544] border border-[#355080] text-[11px] font-bold text-[#FBBF24]">
              Editing Saved Draft
            </span>
          )}
          {isExerciseMode && (
            <span className="cem-teams-status cem-teams-status--staging px-2 py-0.5 rounded text-[11px] font-extrabold">
              EXERCISE STORAGE
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSaveDraft}
            title="Save a named snapshot of this report into Saved Drafts so you can work on multiple reports and return anytime"
            className="eoc-button adaptive-control px-3 py-1.5 text-xs font-extrabold"
          >
            <Save size={14} className="text-[#FBBF24]" aria-hidden="true" />
            <span>Save Draft</span>
          </button>

          <button
            type="button"
            onClick={onNewBlankReport}
            title="Start a fresh blank report draft (saved drafts and published reports remain untouched)"
            className="cem-teams-btn-secondary adaptive-control px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
          >
            <FilePlus2 size={14} aria-hidden="true" />
            <span>New Report</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            aria-expanded={drawerOpen}
            aria-controls="cem-report-drafts-archive-body"
            className="cem-teams-btn-secondary adaptive-control px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
          >
            <Archive size={14} className="text-[#FBBF24]" aria-hidden="true" />
            <span>
              Drafts ({savedDrafts.length}) · Published ({publishedReports.length})
            </span>
            {drawerOpen ? (
              <ChevronUp size={14} aria-hidden="true" />
            ) : (
              <ChevronDown size={14} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {drawerOpen && (
        <div
          id="cem-report-drafts-archive-body"
          className="pt-2.5 border-t border-[#2b3f66]/70 space-y-2.5"
        >
          <div role="tablist" aria-label="Saved drafts and published reports" className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'DRAFTS'}
              onClick={() => setActiveTab('DRAFTS')}
              className={`adaptive-control px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition ${
                activeTab === 'DRAFTS' ? 'cem-teams-btn-primary' : 'cem-teams-btn-secondary'
              }`}
            >
              <FolderOpen size={14} aria-hidden="true" />
              <span>Saved Drafts ({savedDrafts.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'PUBLISHED'}
              onClick={() => setActiveTab('PUBLISHED')}
              className={`adaptive-control px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition ${
                activeTab === 'PUBLISHED' ? 'cem-teams-btn-primary' : 'cem-teams-btn-secondary'
              }`}
            >
              <Lock size={14} aria-hidden="true" />
              <span>Published Archive ({publishedReports.length})</span>
            </button>
          </div>

          {activeTab === 'DRAFTS' ? (
            savedDrafts.length === 0 ? (
              <p className="text-sm text-slate-300 m-0 p-3 rounded-lg bg-[#0d182e] border border-[#273b61]">
                No saved drafts yet. Your current edits already auto-save as you type; click{' '}
                <strong className="text-[#FBBF24]">Save Draft</strong> to keep multiple in-progress reports here.
              </p>
            ) : (
              <ul role="list" className="space-y-2 max-h-60 overflow-y-auto custom-scroll m-0 p-0 list-none">
                {savedDrafts.map((draft) => {
                  const typeMeta = WATCH_REPORT_LABELS[draft.reportType];
                  const isActive = activeDraftId === draft.snapshotId;
                  return (
                    <li
                      key={draft.snapshotId}
                      className={`cem-teams-subcard rounded-lg p-3 flex flex-wrap items-center justify-between gap-2.5 border ${
                        isActive ? 'border-[#FBBF24]' : 'border-[#2c3e66]'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-1.5 py-0.5 rounded bg-[#162544] text-[#FBBF24] text-[11px] font-extrabold">
                            {typeMeta.abbr}
                          </span>
                          <span className="text-sm font-extrabold text-slate-100 truncate">
                            {draft.title || typeMeta.title}
                          </span>
                          <span className="text-xs font-bold text-slate-300">
                            {draft.reportId}
                          </span>
                          {isActive && (
                            <span className="text-[11px] font-extrabold text-emerald-300">
                              (Open)
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-300">
                          {draft.urgencyTag} · Saved{' '}
                          {formatReportDateTime24h(draft.savedAtIso, draft.reportTimeZone)} ·{' '}
                          {draft.entries.length} entries
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onResumeDraft(draft);
                            setDrawerOpen(false);
                          }}
                          className="eoc-button-primary adaptive-control px-3 py-1.5 text-xs"
                        >
                          <FolderOpen size={13} aria-hidden="true" />
                          <span>Resume Draft</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteDraft(draft.snapshotId)}
                          aria-label={`Delete saved draft ${draft.reportId}`}
                          title="Delete saved draft"
                          className="p-2 rounded-lg border-0 bg-transparent hover:bg-red-900/80 text-slate-300 hover:text-red-100 cursor-pointer"
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )
          ) : publishedReports.length === 0 ? (
            <p className="text-sm text-slate-300 m-0 p-3 rounded-lg bg-[#0d182e] border border-[#273b61]">
              No published reports yet. Use <strong className="text-[#FBBF24]">Publish &amp; Deploy</strong>{' '}
              at the bottom of the Report Builder to lock an official versioned record here.
            </p>
          ) : (
            <ul role="list" className="space-y-2 max-h-60 overflow-y-auto custom-scroll m-0 p-0 list-none">
              {publishedReports.map((pub) => {
                const typeMeta = WATCH_REPORT_LABELS[pub.reportType];
                const nextVersion = String(Math.min(99, pub.updateNumber + 2)).padStart(2, '0');
                return (
                  <li
                    key={pub.snapshotId}
                    className="cem-teams-subcard rounded-lg p-3 flex flex-wrap items-center justify-between gap-2.5 border border-emerald-700/60"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-600 text-emerald-200 text-[11px] font-extrabold inline-flex items-center gap-1">
                          <Lock size={10} aria-hidden="true" />
                          <span>FINAL · {typeMeta.abbr}</span>
                        </span>
                        <span className="text-sm font-extrabold text-slate-100 truncate">
                          {pub.title || typeMeta.title}
                        </span>
                        <span className="text-xs font-bold text-[#FBBF24]">{pub.reportId}</span>
                      </div>
                      <div className="text-xs text-slate-300">
                        {pub.urgencyTag} · Published{' '}
                        {formatReportDateTime24h(
                          pub.publishedAtIso || pub.savedAtIso,
                          pub.reportTimeZone
                        )}{' '}
                        by {pub.publishedBy || 'Duty Watch Officer'}
                        {pub.outputFormat ? ` · ${pub.outputFormat.replaceAll('_', ' ')}` : ''}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onCreateUpdateFromPublished(pub);
                          setDrawerOpen(false);
                        }}
                        title={`Clone ${pub.reportId} into a new editable draft incremented to version -${nextVersion} (leaves ${pub.reportId} locked)`}
                        className="eoc-button-primary adaptive-control px-3 py-1.5 text-xs"
                      >
                        <CopyPlus size={13} aria-hidden="true" />
                        <span>Create Update (-{nextVersion})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onReprintPublished(pub)}
                        title={`Open locked official record ${pub.reportId} in print/PDF view`}
                        className="cem-teams-btn-secondary adaptive-control px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer size={13} aria-hidden="true" />
                        <span>Reprint</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
};
