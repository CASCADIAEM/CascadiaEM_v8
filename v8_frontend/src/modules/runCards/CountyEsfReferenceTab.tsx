import React, { useMemo, useState } from 'react';
import { ExternalLink, FileText, Search } from 'lucide-react';
import {
  COUNTY_CEMP_PROFILES,
  WA_EMD_LIBRARY_FOLDERS,
  filterCountyEsfs,
  type CountyId,
} from './countyEsfModel';

const STATUS_BADGE: Record<
  'AVAILABLE' | 'NOT_INCLUDED' | 'PENDING_UPLOAD',
  { label: string; style: string }
> = {
  AVAILABLE: {
    label: 'IN DRIVE',
    style: 'bg-emerald-100 text-emerald-950 border-emerald-500',
  },
  NOT_INCLUDED: {
    label: 'ABSENT IN SET',
    style: 'bg-amber-100 text-amber-950 border-amber-500',
  },
  PENDING_UPLOAD: {
    label: 'PENDING UPLOAD',
    style: 'bg-slate-200 text-slate-900 border-slate-400',
  },
};

export const CountyEsfReferenceTab: React.FC = () => {
  const [selectedCountyId, setSelectedCountyId] = useState<CountyId>('snohomish');
  const [searchQuery, setSearchQuery] = useState('');

  const county = useMemo(
    () =>
      COUNTY_CEMP_PROFILES.find((c) => c.id === selectedCountyId) ??
      COUNTY_CEMP_PROFILES[0],
    [selectedCountyId],
  );

  const filteredEsfs = useMemo(
    () => filterCountyEsfs(county.esfs, searchQuery),
    [county, searchQuery],
  );

  const availableCount = county.esfs.filter((e) => e.status === 'AVAILABLE').length;

  return (
    <div className="space-y-4">
      {/* County Selector Strip */}
      <div className="flex flex-wrap items-center gap-2">
        {COUNTY_CEMP_PROFILES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSelectedCountyId(c.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
              c.id === selectedCountyId
                ? 'bg-[#0F2442] text-[#E0A905] border-[#E0A905]'
                : 'bg-white dark:bg-[#101F38] text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-[#E0A905]'
            }`}
          >
            {c.agencyLabel}{' '}
            <span className="opacity-75 font-mono">
              ({c.loadStatus === 'LOADED' ? 'Ready' : 'Pending'})
            </span>
          </button>
        ))}
      </div>

      {/* County Header Card */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700 text-xs">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">
              {county.agencyLabel} — CEMP &amp; ESF Reference
            </h2>
            <p className="text-slate-600 dark:text-slate-300 mt-0.5 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#E0A905]" aria-hidden="true" />
              <span>Base Plan: {county.basePlanDoc}</span>
            </p>
            <p className="text-slate-700 dark:text-slate-300 mt-1">{county.notes}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="px-2.5 py-1 rounded font-mono font-bold bg-[#0F2442] text-[#E0A905]">
              {availableCount}/15 ESFs
            </span>
            {county.portalUrl && (
              <a
                href={county.portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] hover:border-[#E0A905] font-bold"
              >
                County Portal <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search
          className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search ESF number, title, or scope (e.g., Power, Shelter, ESF 8)..."
          aria-label="Search county ESFs"
          className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#13233E] text-sm"
        />
      </div>

      {/* WA State EMD 12-Subfolder Library Summary */}
      {selectedCountyId === 'wa-emd' && (
        <div className="p-4 rounded-xl bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs">
          <h3 className="font-bold uppercase tracking-wider">
            WA State EMD Drive Library (12 Subfolders)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {WA_EMD_LIBRARY_FOLDERS.map((item) => (
              <div
                key={item.folder}
                className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1628] border border-slate-200 dark:border-slate-700"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">{item.folder}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                      item.status === 'READY'
                        ? 'bg-emerald-100 text-emerald-950 border-emerald-500'
                        : 'bg-slate-200 text-slate-900 border-slate-400'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                  {item.highlights}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ESF Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
        {filteredEsfs.map((esf) => {
          const badge = STATUS_BADGE[esf.status];
          return (
            <div
              key={`${county.id}-${esf.number}`}
              className="p-3 rounded-lg bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700 flex flex-col justify-between gap-2"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono font-bold text-[#0F2442] dark:text-[#E0A905]">
                    {esf.number}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${badge.style}`}
                  >
                    {badge.label}
                  </span>
                </div>
                <div className="font-bold mt-1">{esf.title}</div>
                <p className="text-slate-600 dark:text-slate-300 mt-1 leading-snug">
                  {esf.scope}
                </p>
              </div>
              {esf.sourceFile && (
                <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate pt-1 border-t border-slate-200 dark:border-slate-700">
                  {esf.sourceFile}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
