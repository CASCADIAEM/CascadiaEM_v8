import React, { useEffect, useState } from 'react';
import { FileText, X } from 'lucide-react';
import { motion } from 'framer-motion';
import type { MenuNode } from './sidebarTreeConfig';

interface SystemNotesDrawerProps {
  node: MenuNode;
  onClose: () => void;
}

export const SystemNotesDrawer: React.FC<SystemNotesDrawerProps> = ({ node, onClose }) => {
  const [notes, setNotes] = useState<string>(() => {
    const saved = localStorage.getItem('eoc_watch_notes');
    if (saved) return saved;
    return `# Cascadia EM Watch Center — Shift Handover Notes

- Watch Identity: Cascadia Emergency Management Watch Center
- Contact Phone: (206) 786-5300
- Watch Email: watchcenter@cascadia-em.com

## Shift Reminders
1. Confirm active Activation Level and Activation Phase in the top header.
2. Verify all incoming staff are checked in on the Emergency Worker Register.
3. Review incoming NWS/USGS alerts on the Regional Hazard & COP Map.
4. Keep Incident Log and Unit Log entries verified before shift turnover.`;
  });
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    localStorage.setItem('eoc_watch_notes', notes);
  }, [notes]);

  const handleClear = () => {
    if (window.confirm('Clear all shift handover notes?')) {
      setNotes('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.6 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-[#05070a]/85 backdrop-blur-sm cursor-pointer"
      />
      <motion.div
        role="dialog"
        aria-label={node.name}
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 26, stiffness: 210 }}
        className="relative w-full sm:w-[540px] max-w-[95vw] h-full bg-[#0b0f19] border-l border-[#F59E0B]/40 shadow-2xl flex flex-col z-10"
      >
        <div className="p-5 border-b border-[#243454] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-[#131B2F] border border-[#F59E0B]/40 flex items-center justify-center text-[#FBBF24]">
              <FileText size={20} aria-hidden="true" />
            </span>
            <div>
              <div className="text-xs font-extrabold uppercase text-[#FBBF24]">
                Watch Center Notepad
              </div>
              <h2 className="text-base font-extrabold text-[#f8fafc]">{node.name}</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shift notes drawer"
            className="eoc-button adaptive-control px-3 py-2"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scroll">
          <p className="text-sm text-slate-200">
            Use this local scratchpad for shift turnover reminders and quick phone/radio notes. Edits save automatically to this device.
          </p>
          <textarea
            aria-label="Shift handover notes"
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              setSavedNotice(true);
              setTimeout(() => setSavedNotice(false), 1200);
            }}
            rows={16}
            className="eoc-input text-sm leading-relaxed resize-y"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span>
              {notes.length} characters · {notes.split('\n').length} lines
              {savedNotice && <strong className="ml-2 text-emerald-300">· Saved</strong>}
            </span>
            <button type="button" onClick={handleClear} className="eoc-button adaptive-control text-xs">
              Clear Notes
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
