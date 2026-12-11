import React, { useRef, useState } from 'react';
import { Building2, Upload, RotateCcw, CheckCircle2 } from 'lucide-react';
import {
  CLIENT_BRANDING_PRESETS,
  useClientBranding,
  type OperatingAuthorityMode,
} from '../../config/clientBrandingStore';

export const SettingsBrandingSection: React.FC = () => {
  const { profile, resolved, updateProfile, resetProfile } = useClientBranding();
  const [notice, setNotice] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setNotice('Please select a PNG, JPG, or SVG emblem image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateProfile({ clientLogoDataUrl: reader.result });
        setNotice(`Loaded client emblem (${file.name}). Stored locally in browser storage.`);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <section
      id="settings-branding"
      aria-labelledby="settings-branding-heading"
      className="glass-card adaptive-card space-y-5"
    >
      <div className="border-b border-[#243454] pb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="settings-branding-heading"
            className="text-xl font-extrabold text-[#FBBF24] flex items-center gap-2"
          >
            <Building2 size={20} aria-hidden="true" />
            <span>7. Client Branding &amp; Operating Authority (&ldquo;On Behalf Of&rdquo;)</span>
          </h2>
          <p className="text-sm text-slate-200 mt-1">
            Configure client-specific organization identity, emblem, POC contact block, and whether reports are issued directly, self-managed by a client EOC, or issued by Cascadia Watch Center on behalf of a client jurisdiction.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            resetProfile();
            setNotice('Restored default Cascadia Emergency Management, LLC branding.');
          }}
          className="eoc-button adaptive-control text-xs"
        >
          <RotateCcw size={14} aria-hidden="true" />
          <span>Reset to Cascadia Default</span>
        </button>
      </div>

      {/* Quick Presets */}
      <div className="space-y-1.5">
        <span className="block text-xs font-extrabold uppercase tracking-wide text-slate-300">
          Quick Operating Mode Presets
        </span>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {CLIENT_BRANDING_PRESETS.map((preset) => {
            const isActive =
              profile.operatingMode === preset.profile.operatingMode &&
              (preset.profile.operatingMode === 'CASCADIA_DIRECT' ||
                profile.clientOrganization === preset.profile.clientOrganization);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  updateProfile({ ...preset.profile });
                  setNotice(`Applied preset: ${preset.label}`);
                }}
                className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#162544] border-[#FBBF24] text-slate-100'
                    : 'bg-[#0b0f19] border-[#2c3e66] hover:border-[#FBBF24]/70 text-slate-200'
                }`}
              >
                <div className="text-xs font-extrabold text-[#FBBF24]">{preset.label}</div>
                <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                  {preset.description}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Operating Authority Mode Selector */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1">
          <label htmlFor="brand-op-mode" className="block text-xs font-bold text-slate-200">
            Operating / Sending Authority Mode
          </label>
          <select
            id="brand-op-mode"
            value={profile.operatingMode}
            onChange={(e) =>
              updateProfile({ operatingMode: e.target.value as OperatingAuthorityMode })
            }
            className="eoc-input adaptive-control text-sm font-bold"
          >
            <option value="CASCADIA_DIRECT">
              Cascadia Emergency Management, LLC (Direct Watch Center)
            </option>
            <option value="CASCADIA_ON_BEHALF_OF_CLIENT">
              Cascadia Watch Center Operating on Behalf of Client Jurisdiction
            </option>
            <option value="CLIENT_SELF_MANAGED">
              Client Self-Managed Watch Center / EOC
            </option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="brand-center-name" className="block text-xs font-bold text-slate-200">
            Operating Watch Center Name
          </label>
          <input
            id="brand-center-name"
            value={profile.operatingCenterName}
            onChange={(e) => updateProfile({ operatingCenterName: e.target.value })}
            placeholder="Cascadia Watch Center"
            className="eoc-input adaptive-control text-xs"
          />
        </div>
      </div>

      {profile.operatingMode !== 'CASCADIA_DIRECT' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 rounded-xl bg-[#0b0f19] border border-[#2c3e66]">
          <div className="space-y-1">
            <label htmlFor="brand-client-org" className="block text-xs font-bold text-slate-200">
              Client / Jurisdiction Full Organization Name
            </label>
            <input
              id="brand-client-org"
              value={profile.clientOrganization}
              onChange={(e) => updateProfile({ clientOrganization: e.target.value })}
              placeholder="e.g., City of Edmonds, WA — Office of Emergency Management"
              className="eoc-input adaptive-control text-xs"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="brand-client-short" className="block text-xs font-bold text-slate-200">
              Client Short Name (Used in &ldquo;On Behalf Of&rdquo; Attribution)
            </label>
            <input
              id="brand-client-short"
              value={profile.clientShortName}
              onChange={(e) => updateProfile({ clientShortName: e.target.value })}
              placeholder="e.g., City of Edmonds, WA"
              className="eoc-input adaptive-control text-xs"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="brand-client-poc" className="block text-xs font-bold text-slate-200">
              Point of Contact (POC)
            </label>
            <input
              id="brand-client-poc"
              value={profile.clientPoc}
              onChange={(e) => updateProfile({ clientPoc: e.target.value })}
              placeholder="e.g., Emergency Management Coordinator"
              className="eoc-input adaptive-control text-xs"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="brand-client-email" className="block text-xs font-bold text-slate-200">
              Contact Email
            </label>
            <input
              id="brand-client-email"
              value={profile.clientEmail}
              onChange={(e) => updateProfile({ clientEmail: e.target.value })}
              placeholder="e.g., watchcenter@cascadia-em.com"
              className="eoc-input adaptive-control text-xs"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="brand-client-web" className="block text-xs font-bold text-slate-200">
              Website
            </label>
            <input
              id="brand-client-web"
              value={profile.clientWebsite}
              onChange={(e) => updateProfile({ clientWebsite: e.target.value })}
              placeholder="e.g., www.edmondswa.gov"
              className="eoc-input adaptive-control text-xs"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="brand-client-copy" className="block text-xs font-bold text-slate-200">
              Footer Attribution / Copyright Line (Optional)
            </label>
            <input
              id="brand-client-copy"
              value={profile.clientCopyright}
              onChange={(e) => updateProfile({ clientCopyright: e.target.value })}
              placeholder="Leave blank to retain © 2026 Cascadia Emergency Management, LLC. All rights reserved."
              className="eoc-input adaptive-control text-xs"
            />
          </div>

          <div className="md:col-span-2 flex flex-wrap items-center gap-3 pt-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/svg+xml,image/webp"
              onChange={handleLogoUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="eoc-button adaptive-control text-xs"
            >
              <Upload size={14} aria-hidden="true" />
              <span>Upload Client Seal / Logo (PNG / SVG / JPG)</span>
            </button>
            {profile.clientLogoDataUrl && (
              <button
                type="button"
                onClick={() => {
                  updateProfile({ clientLogoDataUrl: null });
                  setNotice('Cleared custom client logo; using default Cascadia seal.');
                }}
                className="eoc-button adaptive-control text-xs"
              >
                Remove Custom Logo
              </button>
            )}
          </div>
        </div>
      )}

      {/* Live Branding Attribution Preview */}
      <div className="p-3.5 rounded-xl bg-[#0b0f19] border border-[#F59E0B]/40 flex items-center gap-3.5">
        <img
          src={resolved.logoPath}
          alt={`${resolved.headerOrganization} Seal Preview`}
          className="h-12 w-12 shrink-0 object-contain bg-transparent border-0"
        />
        <div className="min-w-0 space-y-0.5 text-xs">
          <div className="font-extrabold text-[#FBBF24] uppercase tracking-wide">
            Active Report &amp; Footer Branding Preview
          </div>
          <div className="font-bold text-slate-100">{resolved.headerOrganization}</div>
          {resolved.operatingAuthorityLine && (
            <div className="text-sky-300 font-semibold">{resolved.operatingAuthorityLine}</div>
          )}
          <div className="text-slate-300">
            {resolved.website} · {resolved.email} · POC: <strong>{resolved.poc}</strong>
          </div>
          <div className="text-slate-300">{resolved.copyright}</div>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="text-xs font-semibold px-3 py-2 rounded-md bg-emerald-950/60 border border-emerald-700 text-emerald-200 flex items-center gap-1.5"
        >
          <CheckCircle2 size={14} aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}
    </section>
  );
};
