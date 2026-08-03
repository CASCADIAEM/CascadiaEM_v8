import React, { useState } from 'react';

export type UnitStatus = 'DISPATCHED' | 'ONSCENE' | 'AVAILABLE' | null;

interface TacticalUnitButtonProps {
  unitId?: string;
  unitName?: string;
  unitType?: 'EVENT_MEDICAL' | 'STANDBY_EMS' | 'SECURITY' | 'COMMAND';
  initialStatus?: UnitStatus;
  initialEventMode?: boolean;
  initial911?: boolean;
  onStatusChange?: (status: UnitStatus, isEvent: boolean, is911: boolean) => void;
}

export const TacticalUnitButton: React.FC<TacticalUnitButtonProps> = ({
  unitId = 'SC-042-ALPHA',
  unitName = 'SECURITY',
  unitType: _unitType = 'EVENT_MEDICAL',
  initialStatus = null,
  initialEventMode = false,
  initial911 = false,
  onStatusChange
}) => {
  const [activeStatus, setActiveStatus] = useState<UnitStatus>(initialStatus);
  const [isEventMode, setIsEventMode] = useState<boolean>(initialEventMode);
  const [is911, setIs911] = useState<boolean>(initial911);

  const toggleStatus = (status: UnitStatus) => {
    const nextStatus = activeStatus === status ? null : status;
    setActiveStatus(nextStatus);
    if (onStatusChange) onStatusChange(nextStatus, isEventMode, is911);
  };

  const toggleEventMode = () => {
    const nextEvent = !isEventMode;
    setIsEventMode(nextEvent);
    if (onStatusChange) onStatusChange(activeStatus, nextEvent, is911);
  };

  const toggle911 = () => {
    const next911 = !is911;
    setIs911(next911);
    if (onStatusChange) onStatusChange(activeStatus, isEventMode, next911);
  };

  const activateAll = () => {
    setActiveStatus('DISPATCHED');
    setIsEventMode(true);
    setIs911(true);
    if (onStatusChange) onStatusChange('DISPATCHED', true, true);
  };

  const resetAll = () => {
    setActiveStatus(null);
    setIsEventMode(false);
    setIs911(false);
    if (onStatusChange) onStatusChange(null, false, false);
  };

  return (
    <div className="flex flex-col md:flex-row gap-8 items-center justify-center p-6 bg-[#f3f3f3] dark:bg-[#1b1b1b] border-2 border-black rounded-xl max-w-4xl mx-auto shadow-md">
      {/* TACTICAL BUTTON DISPLAY AREA */}
      <div className="relative flex flex-col items-center justify-center p-8 bg-[#ffffff] dark:bg-[#2f3131] rounded-xl border-2 border-black min-w-[340px] min-h-[300px]">
        <div className="relative flex flex-col items-center group transition-transform duration-300">
          
          {/* Top Status Slide Banners */}
          <div
            className={`absolute -top-10 w-[290px] py-2 px-4 rounded-t-lg border-2 border-b-0 border-black transition-all duration-300 z-10 font-bold text-center tracking-widest text-lg ${
              activeStatus === 'DISPATCHED'
                ? 'translate-y-0 opacity-100 bg-[#fed65b] text-black'
                : activeStatus === 'ONSCENE'
                ? 'translate-y-0 opacity-100 bg-[#ba1a1a] text-white'
                : activeStatus === 'AVAILABLE'
                ? 'translate-y-0 opacity-100 bg-[#a3a3a3] text-black'
                : 'translate-y-8 opacity-0 pointer-events-none'
            }`}
          >
            {activeStatus || 'STANDBY'}
          </div>

          {/* Central Button Body */}
          <div className="rounded-xl shadow-lg z-30 relative bg-white border-2 border-black p-1">
            <div className="bg-[#e2e2e2] dark:bg-[#1a1c1c] w-[300px] h-[140px] rounded-lg flex flex-col items-center justify-center border-2 border-black relative overflow-hidden">
              
              {/* Event Overlay */}
              <div
                className={`absolute top-0 left-0 w-full bg-black py-2.5 transition-transform duration-300 z-40 ${
                  isEventMode ? 'translate-y-0' : '-translate-y-full'
                }`}
              >
                <span className="block text-center font-extrabold text-white tracking-[0.2em] text-2xl">
                  EVENT
                </span>
              </div>

              {/* Central Unit Name Call Sign (Balanced in space when EVENT is active) */}
              <div className={`flex flex-col items-center justify-center transition-transform duration-300 z-30 relative ${isEventMode ? 'translate-y-5' : 'translate-y-0'}`}>
                <span className="font-extrabold text-black dark:text-white text-4xl tracking-widest uppercase">
                  {unitName.slice(0, 8)}
                </span>
              </div>
            </div>
          </div>

          {/* Bottom Slide Banner (911 Flush to Central Card) */}
          <div
            className={`tactical-slide absolute -bottom-10 w-[290px] bg-[#ba1a1a] py-2 px-6 rounded-b-lg border-2 border-t-0 border-black transition-all duration-300 z-10 flex items-center justify-center ${
              is911 ? 'translate-y-0 opacity-100' : '-translate-y-8 opacity-0 pointer-events-none'
            }`}
          >
            <span className="block text-center font-black text-white text-3xl tracking-widest leading-none">
              911
            </span>
          </div>
        </div>

        {/* State Monitoring Footer */}
        <div className="mt-14 text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-[#4c4546] dark:text-[#cfc4c5]">
            Unit Status: <span className="text-black dark:text-white font-mono">{activeStatus || 'IDLE'}</span>
          </p>
          <p className="text-[11px] font-mono text-[#7e7576] mt-0.5">
            TERMINAL: {unitId}
          </p>
        </div>
      </div>

      {/* DEMO CONTROL PANEL */}
      <div className="flex flex-col gap-3 p-6 bg-white dark:bg-[#1a1c1c] border-2 border-black rounded-xl min-w-[280px]">
        <h3 className="font-bold text-lg text-black dark:text-white border-b-2 border-black pb-2">
          Tactical Unit Controls
        </h3>

        <div className="grid grid-cols-1 gap-2">
          <button
            onClick={() => toggleStatus('DISPATCHED')}
            className={`py-2 px-4 rounded font-bold text-sm border-2 border-black transition-all ${
              activeStatus === 'DISPATCHED' ? 'bg-[#fed65b] text-black shadow-inner' : 'bg-[#e2e2e2] text-black hover:bg-[#fed65b]'
            }`}
          >
            Toggle Dispatched
          </button>

          <button
            onClick={() => toggleStatus('ONSCENE')}
            className={`py-2 px-4 rounded font-bold text-sm border-2 border-black transition-all ${
              activeStatus === 'ONSCENE' ? 'bg-[#ba1a1a] text-white shadow-inner' : 'bg-[#e2e2e2] text-black hover:bg-[#ba1a1a] hover:text-white'
            }`}
          >
            Toggle On Scene
          </button>

          <button
            onClick={() => toggleStatus('AVAILABLE')}
            className={`py-2 px-4 rounded font-bold text-sm border-2 border-black transition-all ${
              activeStatus === 'AVAILABLE' ? 'bg-[#7e7576] text-white shadow-inner' : 'bg-[#e2e2e2] text-black hover:bg-[#7e7576] hover:text-white'
            }`}
          >
            Toggle Available
          </button>

          <button
            onClick={toggleEventMode}
            className={`py-2 px-4 rounded font-bold text-sm border-2 border-black transition-all ${
              isEventMode ? 'bg-black text-[#fed65b] shadow-inner' : 'bg-[#e2e2e2] text-black hover:bg-black hover:text-[#fed65b]'
            }`}
          >
            {isEventMode ? '✓ Event Medical Mode ON' : 'Enable Event Medical Mode'}
          </button>

          <button
            onClick={toggle911}
            className={`py-2 px-4 rounded font-bold text-sm border-2 border-black transition-all ${
              is911 ? 'bg-[#ba1a1a] text-white shadow-inner' : 'bg-[#e2e2e2] text-black hover:bg-[#ba1a1a] hover:text-white'
            }`}
          >
            {is911 ? '🚨 911 Active' : 'Trigger 911 Override'}
          </button>
        </div>

        <div className="flex gap-2 mt-4 pt-3 border-t border-[#cfc4c5]">
          <button
            onClick={activateAll}
            className="flex-1 py-2 bg-black text-white font-bold text-xs rounded border border-black hover:bg-[#735c00]"
          >
            Full Activate
          </button>
          <button
            onClick={resetAll}
            className="flex-1 py-2 bg-[#e2e2e2] text-black font-bold text-xs rounded border border-black hover:bg-[#cfc4c5]"
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  );
};
