import React, { useState } from 'react';
import { Package, PlusCircle } from 'lucide-react';
import { useLocalLedger } from '../../db/useLocalLedger';
import { localLedger } from '../../db/localLedger';
import { generateUuidV7 } from '../../db/uuidv7';
import type { ResourceCatalogRecord } from '../../db/types';
import { useExercise } from '../../context/ExerciseContext';
import { getActiveOperatorSession } from '../../services/auth/rbac';
import { MediaAttachmentStrip } from './MediaAttachmentStrip';

export const ResourceCatalogView: React.FC = () => {
  const snapshot = useLocalLedger();
  const { exerciseFlag } = useExercise();
  const session = getActiveOperatorSession();

  const [assetTag, setAssetTag] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Communications');
  const [femaCode, setFemaCode] = useState('8410');
  const [quantity, setQuantity] = useState('1');
  const [homeLocation, setHomeLocation] = useState('Central Staging Yard');
  const [activeRate, setActiveRate] = useState('35');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetTag.trim() || !name.trim()) return;
    const qty = Math.max(1, Number(quantity) || 1);
    const rate = Number(activeRate) || 0;
    const record: ResourceCatalogRecord = {
      id: generateUuidV7(),
      tenant_id: localLedger.getTenantId(),
      asset_tag: assetTag.trim().toUpperCase(),
      name: name.trim(),
      category: category.trim(),
      fema_equipment_code: femaCode.trim().toUpperCase(),
      quantity: qty,
      quantity_available: qty,
      home_location: homeLocation.trim(),
      standby_rate_usd: Math.round(rate * 0.35 * 100) / 100,
      active_rate_usd: rate,
      rate_unit: 'HOUR',
      status: 'AVAILABLE',
      updated_at: new Date().toISOString(),
      version: 1,
      actor_id: session.actorId,
      source_type: 'Human-Verified',
    };
    localLedger.upsertResource(record, session.actorId);
    setAssetTag('');
    setName('');
  };

  const cycleStatus = (res: ResourceCatalogRecord) => {
    const states: ResourceCatalogRecord['status'][] = ['AVAILABLE', 'STAGED', 'DEPLOYED', 'MAINTENANCE'];
    const next = states[(states.indexOf(res.status) + 1) % states.length];
    localLedger.upsertResource(
      { ...res, status: next, updated_at: new Date().toISOString(), version: res.version + 1 },
      session.actorId
    );
  };

  return (
    <div className="cem-workspace-container space-y-5">
      <header className="border-b border-zinc-800 pb-4">
        <h1 className="text-2xl font-black uppercase tracking-wider text-zinc-100 flex items-center gap-2.5">
          <Package size={24} className="text-[#e0a905]" aria-hidden="true" />
          <span>Resource Catalog</span>
        </h1>
        <p className="text-sm text-zinc-300 mt-1">
          Equipment inventory with asset tags, equipment codes, and inspection photos.
        </p>
      </header>

      <form onSubmit={handleAdd} className="glass-card adaptive-card space-y-4">
        <h2 className="text-base font-extrabold uppercase tracking-wide text-zinc-100">Add Resource Asset</h2>
        <div className="cem-kpi-grid">
          <div className="space-y-1">
            <label htmlFor="res-tag" className="block text-xs font-bold text-zinc-200">Asset Tag</label>
            <input id="res-tag" required value={assetTag} onChange={(e) => setAssetTag(e.target.value)} placeholder="CEM-PUMP-02" className="eoc-input adaptive-control" />
          </div>
          <div className="space-y-1">
            <label htmlFor="res-name" className="block text-xs font-bold text-zinc-200">Resource Name</label>
            <input id="res-name" required value={name} onChange={(e) => setName(e.target.value)} className="eoc-input adaptive-control" />
          </div>
          <div className="space-y-1">
            <label htmlFor="res-cat" className="block text-xs font-bold text-zinc-200">Category</label>
            <input id="res-cat" required value={category} onChange={(e) => setCategory(e.target.value)} className="eoc-input adaptive-control" />
          </div>
          <div className="space-y-1">
            <label htmlFor="res-fema" className="block text-xs font-bold text-zinc-200">FEMA Equipment Code</label>
            <input id="res-fema" required value={femaCode} onChange={(e) => setFemaCode(e.target.value)} className="eoc-input adaptive-control" />
          </div>
          <div className="space-y-1">
            <label htmlFor="res-qty" className="block text-xs font-bold text-zinc-200">Quantity</label>
            <input id="res-qty" type="number" min="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} className="eoc-input adaptive-control" />
          </div>
          <div className="space-y-1">
            <label htmlFor="res-loc" className="block text-xs font-bold text-zinc-200">Home Location</label>
            <input id="res-loc" required value={homeLocation} onChange={(e) => setHomeLocation(e.target.value)} className="eoc-input adaptive-control" />
          </div>
          <div className="space-y-1">
            <label htmlFor="res-rate" className="block text-xs font-bold text-zinc-200">Active Hourly Rate ($)</label>
            <input id="res-rate" type="number" step="0.01" value={activeRate} onChange={(e) => setActiveRate(e.target.value)} className="eoc-input adaptive-control" />
          </div>
          <div className="flex items-end">
            <button type="submit" className="eoc-button-primary adaptive-control w-full">
              <PlusCircle size={15} aria-hidden="true" />
              <span>Register Asset</span>
            </button>
          </div>
        </div>
      </form>

      <ul className="space-y-3" role="list">
        {snapshot.resource_catalog.map((res) => {
          const attachments = snapshot.media_attachments.filter(
            (m) => m.entity_type === 'RESOURCE' && m.entity_id === res.id && m.is_exercise === exerciseFlag
          );
          return (
            <li key={res.id} className="glass-card adaptive-card">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-zinc-100">
                    {res.asset_tag} — {res.name}
                  </h2>
                  <p className="text-xs font-mono text-zinc-300 mt-0.5">
                    Category: {res.category} · FEMA Code: {res.fema_equipment_code} · Home: {res.home_location}
                  </p>
                  <p className="text-xs font-mono text-zinc-300 mt-0.5">
                    Qty: {res.quantity_available}/{res.quantity} · Standby: ${res.standby_rate_usd}/{res.rate_unit} · Active: ${res.active_rate_usd}/{res.rate_unit}
                  </p>
                </div>
                <button type="button" onClick={() => cycleStatus(res)} className="eoc-button adaptive-control font-mono text-xs">
                  Status: {res.status}
                </button>
              </div>
              <MediaAttachmentStrip
                entityType="RESOURCE"
                entityId={res.id}
                incidentId={null}
                attachments={attachments}
                isExercise={exerciseFlag}
                actorId={session.actorId}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
};
