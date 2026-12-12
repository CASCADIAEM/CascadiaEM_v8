import { LOCAL_API_BASE } from '../../services/media/MediaVaultClient';

export interface VaultMbtilesInfo {
  id: string;
  name: string;
  description: string;
  fileName: string;
  format: string;
  isRaster: boolean;
  minzoom: number;
  maxzoom: number;
  bounds: [number, number, number, number] | null;
  tileCount: number;
  tileUrlTemplate: string;
}

export function resolveVaultTileUrlTemplate(relativeOrFull: string): string {
  if (/^https?:\/\//i.test(relativeOrFull)) return relativeOrFull;
  return `${LOCAL_API_BASE}${relativeOrFull.startsWith('/') ? '' : '/'}${relativeOrFull}`;
}

export async function fetchVaultMbtilesList(): Promise<{
  maps: VaultMbtilesInfo[];
  vaultMapsDir: string | null;
}> {
  try {
    const res = await fetch(`${LOCAL_API_BASE}/api/v1/maps/mbtiles`);
    if (!res.ok) return { maps: [], vaultMapsDir: null };
    const data = (await res.json()) as {
      maps?: VaultMbtilesInfo[];
      vaultMapsDir?: string;
    };
    const maps = (data.maps || []).map((m) => ({
      ...m,
      tileUrlTemplate: resolveVaultTileUrlTemplate(m.tileUrlTemplate),
    }));
    return { maps, vaultMapsDir: data.vaultMapsDir || null };
  } catch {
    return { maps: [], vaultMapsDir: null };
  }
}

export async function uploadMbtilesToVault(file: File): Promise<{
  ok: boolean;
  map?: VaultMbtilesInfo;
  error?: string;
}> {
  try {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(`${LOCAL_API_BASE}/api/v1/maps/mbtiles/upload`, {
      method: 'POST',
      body: form,
    });
    const data = (await res.json().catch(() => ({}))) as {
      map?: VaultMbtilesInfo;
      error?: string;
    };
    if (!res.ok || !data.map) {
      return { ok: false, error: data.error || `Upload failed (HTTP ${res.status})` };
    }
    return {
      ok: true,
      map: {
        ...data.map,
        tileUrlTemplate: resolveVaultTileUrlTemplate(data.map.tileUrlTemplate),
      },
    };
  } catch {
    return {
      ok: false,
      error: 'Local backend server (127.0.0.1:5001) is offline; using offline vector fallback.',
    };
  }
}

export async function rasterizePdfMapViaBackend(file: File): Promise<{
  ok: boolean;
  dataUrl?: string;
  mimeType?: string;
  error?: string;
}> {
  try {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(`${LOCAL_API_BASE}/api/v1/maps/pdf-preview`, {
      method: 'POST',
      body: form,
    });
    const data = (await res.json().catch(() => ({}))) as {
      dataUrl?: string;
      mimeType?: string;
      error?: string;
    };
    if (!res.ok || !data.dataUrl) {
      return { ok: false, error: data.error || `PDF render failed (HTTP ${res.status})` };
    }
    return {
      ok: true,
      dataUrl: data.dataUrl,
      mimeType: data.mimeType || 'image/png',
    };
  } catch {
    return {
      ok: false,
      error: 'Local backend server (127.0.0.1:5001) is offline; PDF preview requires the local API.',
    };
  }
}
