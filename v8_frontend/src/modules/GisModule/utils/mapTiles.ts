export type MapTileHealth = 'LIVE_TILES' | 'OFFLINE_GRID';

export const OSM_KEYLESS_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const ESRI_SATELLITE_TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
export const ESRI_TOPO_TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}';

/**
 * Generates a lightweight offline coordinate grid Leaflet GridLayer
 * so maps remain legible and usable with zero external network or API keys.
 */
export function createOfflineGridLayer(L: any): any {
  const OfflineGrid = L.GridLayer.extend({
    createTile(coords: { x: number; y: number; z: number }) {
      const tile = document.createElement('canvas');
      const size = this.getTileSize();
      tile.width = size.x;
      tile.height = size.y;
      const ctx = tile.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0b1426';
        ctx.fillRect(0, 0, size.x, size.y);

        // Subtle sub-grid lines
        ctx.strokeStyle = 'rgba(74, 105, 158, 0.22)';
        ctx.lineWidth = 1;
        for (let step = 64; step < size.x; step += 64) {
          ctx.beginPath();
          ctx.moveTo(step, 0);
          ctx.lineTo(step, size.y);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(0, step);
          ctx.lineTo(size.x, step);
          ctx.stroke();
        }

        // Primary tile border
        ctx.strokeStyle = 'rgba(224, 169, 5, 0.22)';
        ctx.strokeRect(0, 0, size.x, size.y);

        // Clean coordinate tile label
        ctx.fillStyle = 'rgba(203, 213, 225, 0.45)';
        ctx.font = '11px Arial, Helvetica, sans-serif';
        ctx.fillText(`Grid Z${coords.z} (${coords.x}, ${coords.y})`, 10, 20);
      }
      return tile;
    },
  });

  return new OfflineGrid({ zIndex: 0 });
}

export function attachTileHealthListeners(
  tileLayer: any,
  onStatus: (status: MapTileHealth) => void
): () => void {
  let errorCount = 0;

  const handleLoad = () => {
    errorCount = 0;
    onStatus('LIVE_TILES');
  };

  const handleError = () => {
    errorCount += 1;
    if (!navigator.onLine || errorCount >= 2) {
      onStatus('OFFLINE_GRID');
    }
  };

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    onStatus('OFFLINE_GRID');
  }

  tileLayer.on('tileload', handleLoad);
  tileLayer.on('tileerror', handleError);

  return () => {
    tileLayer.off('tileload', handleLoad);
    tileLayer.off('tileerror', handleError);
  };
}
