import React, { useState } from 'react';
import { PlusCircle, Trash2, ShieldAlert } from 'lucide-react';
import {
  DISCIPLINE_LAYERS_META,
  type DisciplineCopItem,
  type DisciplineLayerKey,
  type DisciplineLayerToggles,
} from '../utils/disciplineCopLayers';
import { normalizeLon180 } from '../utils/tsunamiPhysics';

interface GisDisciplineCopTabProps {
  disciplineLayers: DisciplineLayerToggles;
  onToggleDiscipline: (key: DisciplineLayerKey) => void;
  onSetAllDisciplines: (enabled: boolean) => void;
  copItems: DisciplineCopItem[];
  canEditCop: boolean;
  mapInstance: any;
  onAddCopItem: (payload: {
    discipline: DisciplineLayerKey;
    title: string;
    status: DisciplineCopItem['status'];
    keyAttributes: string;
    lat: number;
    lon: number;
  }) => void;
  onRemoveCopItem: (id: string) => void;
}

export const GisDisciplineCopTab: React.FC<GisDisciplineCopTabProps> = ({
  disciplineLayers,
  onToggleDiscipline,
  onSetAllDisciplines,
  copItems,
  canEditCop,
  mapInstance,
  onAddCopItem,
  onRemoveCopItem,
}) => {
  const [discipline, setDiscipline] = useState<DisciplineLayerKey>('police');
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<DisciplineCopItem['status']>('ACTIVE');
  const [keyAttributes, setKeyAttributes] = useState('');
  const [latInput, setLatInput] = useState('47.8107');
  const [lonInput, setLonInput] = useState('-122.3774');

  const selectedMeta =
    DISCIPLINE_LAYERS_META.find((m) => m.key === discipline) || DISCIPLINE_LAYERS_META[0];

  const handleUseMapCenter = () => {
    const center = mapInstance?.getCenter?.();
    if (!center) return;
    setLatInput(Number(center.lat).toFixed(4));
    setLonInput(normalizeLon180(Number(center.lng)).toFixed(4));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditCop || !title.trim()) return;
    const lat = Number(latInput);
    const lon = Number(lonInput);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    onAddCopItem({
      discipline,
      title,
      status,
      keyAttributes,
      lat,
      lon,
    });
    setTitle('');
    setKeyAttributes('');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-extrabold uppercase tracking-wide text-[#FBBF24]">
          Discipline &amp; ESF COP Layers
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => onSetAllDisciplines(true)}
            className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#131B2F] border border-[#2c3e66] text-slate-200 hover:border-[#FBBF24] cursor-pointer"
          >
            Show All
          </button>
          <button
            type="button"
            onClick={() => onSetAllDisciplines(false)}
            className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#131B2F] border border-[#2c3e66] text-slate-200 hover:border-[#FBBF24] cursor-pointer"
          >
            Hide All
          </button>
        </div>
      </div>

      {/* Discipline Layer Checkboxes */}
      <div className="space-y-1.5">
        {DISCIPLINE_LAYERS_META.map((meta) => {
          const count = copItems.filter((i) => i.discipline === meta.key).length;
          return (
            <label
              key={meta.key}
              className="flex items-center justify-between p-2 rounded-lg bg-[#131B2F]/80 hover:bg-[#1a2540] border border-[#243454] cursor-pointer"
            >
              <span className="flex items-center gap-2 text-xs font-bold text-[#f8fafc] min-w-0">
                <span
                  className="inline-flex items-center justify-center px-1.5 py-0.5 rounded text-[10px] font-extrabold text-white shrink-0"
                  style={{ backgroundColor: meta.color }}
                >
                  {meta.badge}
                </span>
                <span className="truncate">{meta.label}</span>
                <span className="text-[10px] text-slate-300 shrink-0">({meta.esfCode})</span>
              </span>
              <span className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-extrabold text-[#FBBF24]">{count}</span>
                <input
                  type="checkbox"
                  checked={disciplineLayers[meta.key]}
                  onChange={() => onToggleDiscipline(meta.key)}
                  className="accent-[#FBBF24] h-4 w-4 rounded cursor-pointer"
                />
              </span>
            </label>
          );
        })}
      </div>

      {/* Add Discipline Update to Unified COP */}
      {canEditCop ? (
        <form
          onSubmit={handleSubmit}
          className="p-3 rounded-lg bg-[#131B2F] border border-[#2c3e66] space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#FBBF24]">
              Post Discipline Asset / Report to COP
            </span>
            <button
              type="button"
              onClick={handleUseMapCenter}
              className="text-[11px] font-bold text-sky-300 underline cursor-pointer"
            >
              Use Map Center
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Discipline or ESF"
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value as DisciplineLayerKey)}
              className="eoc-input text-xs py-1.5"
            >
              {DISCIPLINE_LAYERS_META.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label} ({m.esfCode})
                </option>
              ))}
            </select>
            <select
              aria-label="Asset status"
              value={status}
              onChange={(e) => setStatus(e.target.value as DisciplineCopItem['status'])}
              className="eoc-input text-xs py-1.5"
            >
              <option value="ACTIVE">Active</option>
              <option value="STAGED">Staged</option>
              <option value="MONITORING">Monitoring</option>
              <option value="RESOLVED">Resolved</option>
            </select>
          </div>

          <input
            aria-label="COP item title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g., Main St Road Closure / Engine 17 Staging)"
            className="eoc-input text-xs py-1.5"
          />

          <input
            aria-label="Key operational attributes"
            value={keyAttributes}
            onChange={(e) => setKeyAttributes(e.target.value)}
            placeholder={selectedMeta.keyAttributePrompt}
            className="eoc-input text-xs py-1.5"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              aria-label="Latitude"
              value={latInput}
              onChange={(e) => setLatInput(e.target.value)}
              placeholder="Lat (47.8107)"
              className="eoc-input text-xs py-1.5"
            />
            <input
              aria-label="Longitude"
              value={lonInput}
              onChange={(e) => setLonInput(e.target.value)}
              placeholder="Lon (-122.3774)"
              className="eoc-input text-xs py-1.5"
            />
          </div>

          <button type="submit" className="eoc-button-primary w-full py-1.5 text-xs">
            <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add to Common Operating Picture</span>
          </button>
        </form>
      ) : (
        <div role="status" className="p-2.5 rounded-lg bg-amber-950/60 border border-[#F59E0B]/50 text-xs text-amber-100 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Read-only COP view: editing discipline markers requires an operational or discipline seat.</span>
        </div>
      )}

      {/* Active COP Markers List */}
      {copItems.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-extrabold uppercase text-slate-300">
            Active Discipline COP Items ({copItems.length})
          </div>
          <div className="space-y-1.5 max-h-40 overflow-y-auto custom-scroll pr-1">
            {copItems.map((item) => (
              <div
                key={item.id}
                className="p-2 rounded bg-[#131B2F] border border-[#243454] flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[#f8fafc] truncate">
                    [{item.esfCode}] {item.title}
                  </div>
                  <div className="text-[11px] text-slate-300 truncate">{item.keyAttributes}</div>
                </div>
                {canEditCop && (
                  <button
                    type="button"
                    aria-label={`Remove ${item.title}`}
                    onClick={() => onRemoveCopItem(item.id)}
                    className="p-1 rounded text-red-300 hover:bg-red-950 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
