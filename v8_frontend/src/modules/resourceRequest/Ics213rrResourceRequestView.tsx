import React, { useEffect, useMemo, useState } from 'react';
import { Download, PackagePlus, Printer, ShieldCheck } from 'lucide-react';
import {
  calculateEstimatedTotalCost,
  createIcs213rrRequest,
  formatIcs213rrExportText,
  loadIcs213rrRequests,
  updateIcs213rrStatus,
  type Ics213rrPriority,
  type Ics213rrRequest,
  type Ics213rrStatus,
} from './ics213rrStore';
import { recordResourceRequestWithAuditLog } from '../../services/unifiedShiftLedger';
import { useExerciseMode } from '../../context/ExerciseModeContext';

export interface Ics213rrResourceRequestViewProps {
  isExerciseMode?: boolean;
  defaultIncidentName?: string;
  defaultRequestedBy?: string;
}

const STATUS_OPTIONS: Ics213rrStatus[] = [
  'Draft',
  'Submitted',
  'Approved',
  'Ordered',
  'En Route',
  'Filled',
];

const PRIORITY_BADGE: Record<Ics213rrPriority, string> = {
  Urgent: 'bg-red-100 text-red-950 border-red-500',
  Routine: 'bg-amber-100 text-amber-950 border-amber-500',
  Low: 'bg-slate-200 text-slate-900 border-slate-400',
};

export const Ics213rrResourceRequestView: React.FC<Ics213rrResourceRequestViewProps> = ({
  isExerciseMode: exerciseProp,
  defaultIncidentName = 'Active Regional Response',
  defaultRequestedBy = 'LOGISTICS',
}) => {
  const { isExerciseMode: globalExercise } = useExerciseMode();
  const isExerciseMode = exerciseProp ?? globalExercise;
  const [requests, setRequests] = useState<Ics213rrRequest[]>(() =>
    loadIcs213rrRequests(isExerciseMode),
  );
  const [incidentName, setIncidentName] = useState(defaultIncidentName);
  const [priority, setPriority] = useState<Ics213rrPriority>('Routine');
  const [quantity, setQuantity] = useState(1);
  const [kindAndType, setKindAndType] = useState('');
  const [description, setDescription] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState('EOC Staging Area');
  const [requestedBy, setRequestedBy] = useState(defaultRequestedBy);
  const [estimatedCostUsd, setEstimatedCostUsd] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    setRequests(loadIcs213rrRequests(isExerciseMode));
  }, [isExerciseMode]);

  const totalCost = useMemo(() => calculateEstimatedTotalCost(requests), [requests]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;

    const req = createIcs213rrRequest({
      incidentName,
      priority,
      quantity,
      kindAndType,
      description,
      deliveryLocation,
      requestedBy,
      estimatedCostUsd,
      isExercise: isExerciseMode,
      sequenceNumber: requests.length + 1,
    });

    const { requests: updated } = recordResourceRequestWithAuditLog(isExerciseMode, req);
    setRequests(updated);
    setKindAndType('');
    setDescription('');
    setQuantity(1);
    setEstimatedCostUsd(0);
    setStatusMessage(`Submitted ${req.requestNumber} (${req.priority}) and logged to ICS-214.`);
  };

  const handleStatusChange = (id: string, nextStatus: Ics213rrStatus) => {
    const updated = updateIcs213rrStatus(isExerciseMode, id, nextStatus);
    setRequests(updated);
    setStatusMessage(`Updated request status to ${nextStatus}.`);
  };

  const handleExport = () => {
    const text = formatIcs213rrExportText(requests, isExerciseMode);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${isExerciseMode ? 'EXERCISE_' : ''}ICS-213RR_Resource_Requests.txt`;
    link.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Exported ICS-213RR Resource Request summary.');
  };

  return (
    <section
      aria-label="ICS Form 213RR Resource Request"
      className="flex flex-col gap-4 p-4 sm:p-6 bg-slate-50 dark:bg-[#0B1628] text-slate-900 dark:text-slate-100 rounded-xl border border-slate-200 dark:border-slate-700"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-700 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-[#0F2442] text-[#E0A905] border border-[#E0A905]/40">
            <PackagePlus className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              ICS Form 213RR — Resource Request Message
            </p>
            <h1 className="text-lg font-bold tracking-tight">Resource Request Tracker</h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isExerciseMode && (
            <span className="inline-flex items-center px-3 py-1 rounded-md text-xs font-bold bg-amber-100 text-amber-950 border border-amber-500">
              EXERCISE MODE — ISOLATED
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold bg-slate-200 dark:bg-[#13233E]">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            Est. Total: ${totalCost.toLocaleString('en-US')}
          </span>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-white dark:bg-[#13233E] border border-slate-300 dark:border-slate-600 hover:border-[#E0A905]"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Export
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-[#0F2442] text-[#E0A905] border border-[#E0A905]/60 hover:bg-[#17335C]"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            Print ICS-213RR
          </button>
        </div>
      </header>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-xl bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700"
      >
        <label className="md:col-span-2 flex flex-col gap-1 text-xs font-bold">
          <span>Incident Name</span>
          <input
            type="text"
            value={incidentName}
            onChange={(e) => setIncidentName(e.target.value)}
            required
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] text-sm font-normal"
          />
        </label>

        <label className="md:col-span-1 flex flex-col gap-1 text-xs font-bold">
          <span>Priority</span>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as Ics213rrPriority)}
            className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] text-sm"
          >
            <option value="Urgent">Urgent</option>
            <option value="Routine">Routine</option>
            <option value="Low">Low</option>
          </select>
        </label>

        <label className="md:col-span-1 flex flex-col gap-1 text-xs font-bold">
          <span>Quantity</span>
          <input
            type="number"
            min={1}
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            required
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] text-sm"
          />
        </label>

        <label className="md:col-span-2 flex flex-col gap-1 text-xs font-bold">
          <span>Kind &amp; Type (FEMA Resource Typing)</span>
          <input
            type="text"
            value={kindAndType}
            onChange={(e) => setKindAndType(e.target.value)}
            placeholder="e.g., Type 1 Mobile Generator"
            required
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] text-sm font-normal"
          />
        </label>

        <label className="md:col-span-3 flex flex-col gap-1 text-xs font-bold">
          <span>Detailed Resource Description</span>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Specify capabilities, fuel/operator needs, or duration..."
            required
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] text-sm font-normal"
          />
        </label>

        <label className="md:col-span-1 flex flex-col gap-1 text-xs font-bold">
          <span>Delivery Location</span>
          <input
            type="text"
            value={deliveryLocation}
            onChange={(e) => setDeliveryLocation(e.target.value)}
            required
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] text-sm font-normal"
          />
        </label>

        <label className="md:col-span-1 flex flex-col gap-1 text-xs font-bold">
          <span>Requested By</span>
          <input
            type="text"
            value={requestedBy}
            onChange={(e) => setRequestedBy(e.target.value)}
            required
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] text-sm font-normal"
          />
        </label>

        <label className="md:col-span-1 flex flex-col gap-1 text-xs font-bold">
          <span>Est. Cost (USD)</span>
          <input
            type="number"
            min={0}
            step={50}
            value={estimatedCostUsd}
            onChange={(e) => setEstimatedCostUsd(Number(e.target.value))}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] text-sm"
          />
        </label>

        <div className="md:col-span-6 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider bg-[#E0A905] text-[#0B1628] hover:bg-amber-400 transition-colors"
          >
            <PackagePlus className="w-4 h-4" aria-hidden="true" />
            Submit Resource Request
          </button>
        </div>
      </form>

      {statusMessage && (
        <p role="status" className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          {statusMessage}
        </p>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101F38]">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-100 dark:bg-[#0B1628] border-b border-slate-200 dark:border-slate-700 text-xs uppercase tracking-wider">
              <th scope="col" className="py-3 px-4 font-bold">Request #</th>
              <th scope="col" className="py-3 px-4 font-bold">Priority</th>
              <th scope="col" className="py-3 px-4 font-bold">Resource &amp; Delivery</th>
              <th scope="col" className="py-3 px-4 font-bold text-right">Est. Cost</th>
              <th scope="col" className="py-3 px-4 font-bold text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
            {requests.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 px-4 text-center text-slate-600 dark:text-slate-300">
                  No resource requests submitted yet. Use the form above to log an ICS-213RR request.
                </td>
              </tr>
            ) : (
              requests.map((req) => (
                <tr key={req.id} className="hover:bg-slate-50 dark:hover:bg-[#162947]">
                  <td className="py-3 px-4 font-mono text-xs font-bold whitespace-nowrap align-top">
                    <div>{req.requestNumber}</div>
                    <div className="text-[11px] font-normal text-slate-500">{req.dateTime24h}</div>
                  </td>
                  <td className="py-3 px-4 align-top whitespace-nowrap">
                    <span
                      className={`inline-block px-2 py-0.5 rounded border text-xs font-bold ${PRIORITY_BADGE[req.priority]}`}
                    >
                      {req.priority.toUpperCase()}
                    </span>
                  </td>
                  <td className="py-3 px-4 align-top">
                    <div className="font-bold">
                      {req.quantity} × {req.kindAndType}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300">{req.description}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Deliver to: {req.deliveryLocation} • Requested by: {req.requestedBy}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold align-top whitespace-nowrap">
                    ${req.estimatedCostUsd.toLocaleString('en-US')}
                  </td>
                  <td className="py-3 px-4 text-right align-top whitespace-nowrap">
                    <select
                      aria-label={`Status for ${req.requestNumber}`}
                      value={req.status}
                      onChange={(e) => handleStatusChange(req.id, e.target.value as Ics213rrStatus)}
                      className="px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] text-xs font-bold"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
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
