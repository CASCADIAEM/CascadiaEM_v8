import React from 'react';

interface Props {
  logs: string[];
}

export const DispatchTelemetry: React.FC<Props> = ({ logs }) => {
  return (
    <div className="bg-zinc-950/60 border border-zinc-800/80 rounded-xl p-4 flex flex-col gap-2.5 backdrop-blur-sm shadow-inner">
      <div className="flex items-center justify-between border-b border-zinc-900 pb-1.5">
        <span className="text-[10px] font-black text-[#ffd700] tracking-widest uppercase flex items-center gap-1.5 font-mono">
          <span className="w-1.5 h-1.5 bg-[#ffd700] rounded-full animate-ping"></span> Real-Time Net Telemetry Log Feed
        </span>
        <span className="text-[9px] text-zinc-500 font-extrabold tracking-widest uppercase">ACTIVE POLLING MODE // SECURE</span>
      </div>
      <div className="flex flex-col gap-1 max-h-[110px] overflow-y-auto pr-1 custom-scroll text-[10px] font-mono text-zinc-400">
        {logs.map((log, index) => (
          <div key={index} className="flex gap-2 leading-relaxed uppercase hover:bg-zinc-900/40 p-1 rounded transition-colors">
            <span className="text-[#ffd700] font-black shrink-0">&gt;&gt;</span>
            <span className="break-all">{log}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
