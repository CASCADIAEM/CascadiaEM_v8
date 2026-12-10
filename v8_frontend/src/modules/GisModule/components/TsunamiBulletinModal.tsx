import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, RefreshCw, ShieldAlert, CheckCircle2, X, FilePlus2 } from 'lucide-react';
import type { TsunamiBulletinData } from '../utils/liveFeeds';

interface TsunamiBulletinModalProps {
  open: boolean;
  bulletin: TsunamiBulletinData | null;
  loading: boolean;
  onRefresh: () => void;
  onAddToReport?: () => void;
  onClose: () => void;
}

export const TsunamiBulletinModal: React.FC<TsunamiBulletinModalProps> = ({
  open,
  bulletin,
  loading,
  onRefresh,
  onAddToReport,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [addedToReport, setAddedToReport] = useState(false);

  useEffect(() => {
    if (open) setAddedToReport(false);
  }, [open, bulletin?.bulletinId]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="tsunami-bulletin-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="w-full max-w-3xl"
    >
      <div className="bg-[#0B1120] text-[#f8fafc] border border-[#F59E0B]/45 rounded-xl overflow-hidden flex flex-col max-h-[85dvh]">
        {/* Header */}
        <header className="bg-[#0b0f19] border-b border-[#F59E0B]/40 px-5 py-4 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-[#FBBF24]">
              {bulletin?.hasActiveAlert ? (
                <ShieldAlert size={15} className="text-red-400" aria-hidden="true" />
              ) : (
                <CheckCircle2 size={15} className="text-emerald-400" aria-hidden="true" />
              )}
              <span>Official NOAA / NWS Tsunami Bulletin</span>
            </div>
            <h1 id="tsunami-bulletin-modal-title" className="text-lg font-extrabold text-[#f8fafc]">
              {bulletin?.headline || 'Loading latest official tsunami bulletin...'}
            </h1>
            {bulletin && (
              <p className="text-xs text-slate-300">
                Issuing Office: <strong className="text-slate-100">{bulletin.issuingOffice}</strong> · Issued:{' '}
                <strong className="text-slate-100">{new Date(bulletin.issuedAt).toLocaleString()}</strong> ({bulletin.bulletinId})
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close tsunami bulletin window"
            className="eoc-button adaptive-control px-2.5 py-1.5"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        {/* Verbatim Official Bulletin Text */}
        <div className="p-5 overflow-y-auto custom-scroll flex-1 space-y-4">
          <pre className="typewriter-doc text-xs sm:text-sm leading-relaxed whitespace-pre-wrap bg-[#05070a] border border-[#243454] rounded-lg p-4 text-slate-100 select-text">
            {loading
              ? 'Fetching latest official NOAA / NWS tsunami bulletin...'
              : bulletin?.bulletinText || 'No bulletin text available.'}
          </pre>
        </div>

        {/* Footer Actions */}
        <footer className="bg-[#0b0f19] border-t border-[#243454] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {onAddToReport && bulletin && (
              <button
                type="button"
                onClick={() => {
                  onAddToReport();
                  setAddedToReport(true);
                }}
                className="eoc-button-primary adaptive-control text-xs"
              >
                <FilePlus2 size={14} aria-hidden="true" />
                <span>{addedToReport ? 'Added to Watch Center Report' : 'Add to Watch Center Report'}</span>
              </button>
            )}
            <a
              href={bulletin?.officialPortalUrl || 'https://www.tsunami.gov/'}
              target="_blank"
              rel="noopener noreferrer"
              className="eoc-button adaptive-control text-xs no-underline"
            >
              <span>Open Official Tsunami.gov</span>
              <ExternalLink size={14} aria-hidden="true" />
            </a>
            {bulletin?.bulletinUrl && bulletin.bulletinUrl !== bulletin.officialPortalUrl && (
              <a
                href={bulletin.bulletinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="eoc-button adaptive-control text-xs no-underline"
              >
                <span>Open Official NWS Alert Page</span>
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={onRefresh} disabled={loading} className="eoc-button adaptive-control text-xs">
              <RefreshCw size={14} aria-hidden="true" />
              <span>{loading ? 'Refreshing...' : 'Refresh Bulletin'}</span>
            </button>
            <button type="button" onClick={onClose} className="eoc-button adaptive-control text-xs">
              Close
            </button>
          </div>
        </footer>
      </div>
    </dialog>
  );
};
