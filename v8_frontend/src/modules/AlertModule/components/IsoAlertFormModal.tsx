// -------------------------------------------------------------
// Alert Composition Popup Modal Window
// -------------------------------------------------------------

import React from 'react';
import { X, ShieldAlert } from 'lucide-react';
import { IsoAlertForm } from './IsoAlertForm';
import type { IsoAlertData } from './IsoAlertCard';

interface IsoAlertFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitDraft: (alert: IsoAlertData) => void;
  isSimulation: boolean;
}

export const IsoAlertFormModal: React.FC<IsoAlertFormModalProps> = ({
  isOpen,
  onClose,
  onSubmitDraft,
  isSimulation,
}) => {
  if (!isOpen) return null;

  const handleSubmitAndClose = (alert: IsoAlertData) => {
    onSubmitDraft(alert);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-[#131B2F] border border-[#1E293B] rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl relative my-8">
        {/* Modal Header */}
        <div className="flex justify-between items-center border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-amber-400" />
            <h2 className="text-sm font-mono font-black uppercase text-white tracking-wider">
              Emergency Alert Composition Window
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition"
            title="Close Window"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Composition */}
        <IsoAlertForm onSubmitDraft={handleSubmitAndClose} isSimulation={isSimulation} />
      </div>
    </div>
  );
};
