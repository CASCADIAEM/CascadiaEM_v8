import { escapeTemplateText } from '../sitrep/lockedTemplateEngine';
import {
  LOCAL_RESPONSE_FEATURES,
  type LocalVectorFeature,
  type ResponseOverlayId,
} from './localMapLibraryStore';

export interface OverlayRenderContext {
  overlays: ResponseOverlayId[];
  customVectorFeatures: LocalVectorFeature[];
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
  mgrsZoneLabel: string;
  mapTop: number;
  mapBottom: number;
  width: number;
  projectX: (lon: number) => number;
  projectY: (lat: number) => number;
}

export function renderResponseOverlaysSvg(params: OverlayRenderContext): string {
  const {
    overlays,
    customVectorFeatures,
    minLat,
    maxLat,
    minLon,
    maxLon,
    mgrsZoneLabel,
    mapTop,
    mapBottom,
    width,
    projectX,
    projectY,
  } = params;
  const parts: string[] = [];

  if (overlays.includes('MGRS_USNG_GRID')) {
    for (let c = 1; c < 4; c++) {
      const x = projectX(minLon + ((maxLon - minLon) * c) / 4);
      parts.push(
        `<line x1="${x.toFixed(1)}" y1="${mapTop}" x2="${x.toFixed(1)}" y2="${mapBottom}" stroke="#0f766e" stroke-width="1.2" stroke-opacity="0.55" />`
      );
      parts.push(
        `<text x="${(x + 4).toFixed(1)}" y="${mapTop + 16}" font-family="Arial, Helvetica, sans-serif" font-size="11" font-weight="700" fill="#0f766e">${escapeTemplateText(mgrsZoneLabel)} E${c}0</text>`
      );
    }
    for (let r = 1; r < 3; r++) {
      const y = projectY(minLat + ((maxLat - minLat) * r) / 3);
      parts.push(
        `<line x1="0" y1="${y.toFixed(1)}" x2="${width}" y2="${y.toFixed(1)}" stroke="#0f766e" stroke-width="1.2" stroke-opacity="0.55" />`
      );
      parts.push(
        `<text x="10" y="${(y - 4).toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="11" font-weight="700" fill="#0f766e">${escapeTemplateText(mgrsZoneLabel)} N${r}0</text>`
      );
    }
  }

  if (overlays.includes('SEARCH_GRIDS_SECTORS')) {
    const rowLetters = ['A', 'B', 'C'];
    const x0 = projectX(minLon);
    const x1 = projectX(maxLon);
    const y0 = projectY(maxLat);
    const y1 = projectY(minLat);
    const cellW = (x1 - x0) / 3;
    const cellH = (y1 - y0) / 3;
    parts.push(
      `<rect x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${Math.max(10, x1 - x0).toFixed(1)}" height="${Math.max(10, y1 - y0).toFixed(1)}" fill="none" stroke="#0284c7" stroke-width="2.2" />`
    );
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const sx = x0 + c * cellW;
        const sy = y0 + r * cellH;
        const label = `SECTOR ${rowLetters[r]}${c + 1}`;
        parts.push(
          `<rect x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" width="${Math.max(10, cellW).toFixed(1)}" height="${Math.max(10, cellH).toFixed(1)}" fill="#0284c7" fill-opacity="0.06" stroke="#0284c7" stroke-width="1.4" stroke-dasharray="6 4" />`
        );
        parts.push(
          `<text x="${(sx + 8).toFixed(1)}" y="${(sy + 18).toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="12" font-weight="800" fill="#0369a1" stroke="#ffffff" stroke-width="3" paint-order="stroke">${label}</text>`
        );
      }
    }
  }

  if (customVectorFeatures.length > 0 && (overlays.includes('HAZARD_POLYGONS') || overlays.length === 0)) {
    for (const feat of customVectorFeatures.slice(0, 32)) {
      const color =
        feat.color ||
        (feat.category === 'HYDRANT'
          ? '#dc2626'
          : feat.category === 'STAGING'
            ? '#d97706'
            : feat.category === 'SECTOR'
              ? '#0284c7'
              : '#9333ea');
      if (feat.geometryType === 'Polygon' && feat.coordinates.length >= 3) {
        const pts = feat.coordinates
          .map(([lon, lat]) => `${projectX(lon).toFixed(1)},${projectY(lat).toFixed(1)}`)
          .join(' ');
        parts.push(
          `<polygon points="${pts}" fill="${color}" fill-opacity="0.24" stroke="#ffffff" stroke-width="5" /><polygon points="${pts}" fill="none" stroke="${color}" stroke-width="2.8" />`
        );
      } else if (feat.geometryType === 'LineString' && feat.coordinates.length >= 2) {
        const pts = feat.coordinates
          .map(([lon, lat]) => `${projectX(lon).toFixed(1)},${projectY(lat).toFixed(1)}`)
          .join(' ');
        parts.push(
          `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" />`
        );
      } else if (feat.geometryType === 'Point' && feat.coordinates[0]) {
        const [lon, lat] = feat.coordinates[0];
        const x = projectX(lon);
        const y = projectY(lat);
        parts.push(
          `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="${color}" stroke="#ffffff" stroke-width="2" />`
        );
        parts.push(
          `<text x="${(x + 9).toFixed(1)}" y="${(y + 4).toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="12" font-weight="800" fill="#0f172a" stroke="#ffffff" stroke-width="3" paint-order="stroke">${escapeTemplateText(feat.name.slice(0, 34))}</text>`
        );
      }
    }
  }

  if (overlays.includes('HYDRANTS_WATER')) {
    for (const h of LOCAL_RESPONSE_FEATURES.HYDRANTS_WATER) {
      const x = projectX(h.lon);
      const y = projectY(h.lat);
      if (x < 16 || x > width - 16 || y < mapTop + 16 || y > mapBottom - 16) continue;
      parts.push(
        `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="#dc2626" stroke="#ffffff" stroke-width="2" />`
      );
      parts.push(
        `<text x="${(x + 9).toFixed(1)}" y="${(y + 4).toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="11.5" font-weight="800" fill="#991b1b" stroke="#ffffff" stroke-width="3" paint-order="stroke">${escapeTemplateText(h.code)}</text>`
      );
    }
  }

  if (overlays.includes('STAGING_INFRASTRUCTURE')) {
    for (const s of LOCAL_RESPONSE_FEATURES.STAGING_INFRASTRUCTURE) {
      const x = projectX(s.lon);
      const y = projectY(s.lat);
      if (x < 16 || x > width - 16 || y < mapTop + 16 || y > mapBottom - 16) continue;
      parts.push(
        `<rect x="${(x - 6).toFixed(1)}" y="${(y - 6).toFixed(1)}" width="12" height="12" rx="2" fill="#d97706" stroke="#ffffff" stroke-width="2" />`
      );
      parts.push(
        `<text x="${(x + 9).toFixed(1)}" y="${(y + 4).toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="11.5" font-weight="800" fill="#78350f" stroke="#ffffff" stroke-width="3" paint-order="stroke">${escapeTemplateText(s.code)}</text>`
      );
    }
  }

  return parts.join('\n');
}

export function drawResponseOverlaysCanvas(
  ctx: CanvasRenderingContext2D,
  params: OverlayRenderContext
): void {
  const {
    overlays,
    customVectorFeatures,
    minLat,
    maxLat,
    minLon,
    maxLon,
    mgrsZoneLabel,
    mapTop,
    mapBottom,
    width,
    projectX,
    projectY,
  } = params;

  const drawLabelWithHalo = (text: string, x: number, y: number, fill: string, font: string) => {
    ctx.save();
    ctx.font = font;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
    ctx.restore();
  };

  if (overlays.includes('MGRS_USNG_GRID')) {
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 118, 110, 0.55)';
    ctx.lineWidth = 1.25;
    for (let c = 1; c < 4; c++) {
      const x = projectX(minLon + ((maxLon - minLon) * c) / 4);
      ctx.beginPath();
      ctx.moveTo(x, mapTop);
      ctx.lineTo(x, mapBottom);
      ctx.stroke();
      drawLabelWithHalo(`${mgrsZoneLabel} E${c}0`, x + 4, mapTop + 16, '#0f766e', '700 11px Arial, Helvetica, sans-serif');
    }
    for (let r = 1; r < 3; r++) {
      const y = projectY(minLat + ((maxLat - minLat) * r) / 3);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
      drawLabelWithHalo(`${mgrsZoneLabel} N${r}0`, 10, y - 4, '#0f766e', '700 11px Arial, Helvetica, sans-serif');
    }
    ctx.restore();
  }

  if (overlays.includes('SEARCH_GRIDS_SECTORS')) {
    const rowLetters = ['A', 'B', 'C'];
    const x0 = projectX(minLon);
    const x1 = projectX(maxLon);
    const y0 = projectY(maxLat);
    const y1 = projectY(minLat);
    const cellW = (x1 - x0) / 3;
    const cellH = (y1 - y0) / 3;

    ctx.save();
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.4;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const sx = x0 + c * cellW;
        const sy = y0 + r * cellH;
        ctx.fillStyle = 'rgba(2, 132, 199, 0.06)';
        ctx.fillRect(sx, sy, cellW, cellH);
        ctx.strokeRect(sx, sy, cellW, cellH);
        drawLabelWithHalo(`SECTOR ${rowLetters[r]}${c + 1}`, sx + 8, sy + 18, '#0369a1', '800 12px Arial, Helvetica, sans-serif');
      }
    }
    ctx.restore();
  }

  if (customVectorFeatures.length > 0 && (overlays.includes('HAZARD_POLYGONS') || overlays.length === 0)) {
    for (const feat of customVectorFeatures.slice(0, 32)) {
      const color =
        feat.color ||
        (feat.category === 'HYDRANT'
          ? '#dc2626'
          : feat.category === 'STAGING'
            ? '#d97706'
            : feat.category === 'SECTOR'
              ? '#0284c7'
              : '#9333ea');
      ctx.save();
      if (feat.geometryType === 'Polygon' && feat.coordinates.length >= 3) {
        ctx.beginPath();
        feat.coordinates.forEach(([lon, lat], idx) => {
          const px = projectX(lon);
          const py = projectY(lat);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = color;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.stroke();
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = color;
        ctx.stroke();
      } else if (feat.geometryType === 'LineString' && feat.coordinates.length >= 2) {
        ctx.beginPath();
        feat.coordinates.forEach(([lon, lat], idx) => {
          const px = projectX(lon);
          const py = projectY(lat);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.lineWidth = 3;
        ctx.strokeStyle = color;
        ctx.stroke();
      } else if (feat.geometryType === 'Point' && feat.coordinates[0]) {
        const [lon, lat] = feat.coordinates[0];
        const px = projectX(lon);
        const py = projectY(lat);
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        drawLabelWithHalo(feat.name.slice(0, 34), px + 9, py + 4, '#0f172a', '800 12px Arial, Helvetica, sans-serif');
      }
      ctx.restore();
    }
  }

  if (overlays.includes('HYDRANTS_WATER')) {
    for (const h of LOCAL_RESPONSE_FEATURES.HYDRANTS_WATER) {
      const px = projectX(h.lon);
      const py = projectY(h.lat);
      if (px < 16 || px > width - 16 || py < mapTop + 16 || py > mapBottom - 16) continue;
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#dc2626';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.restore();
      drawLabelWithHalo(h.code, px + 9, py + 4, '#991b1b', '800 11.5px Arial, Helvetica, sans-serif');
    }
  }

  if (overlays.includes('STAGING_INFRASTRUCTURE')) {
    for (const s of LOCAL_RESPONSE_FEATURES.STAGING_INFRASTRUCTURE) {
      const px = projectX(s.lon);
      const py = projectY(s.lat);
      if (px < 16 || px > width - 16 || py < mapTop + 16 || py > mapBottom - 16) continue;
      ctx.save();
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.fillRect(px - 6, py - 6, 12, 12);
      ctx.strokeRect(px - 6, py - 6, 12, 12);
      ctx.restore();
      drawLabelWithHalo(s.code, px + 9, py + 4, '#78350f', '800 11.5px Arial, Helvetica, sans-serif');
    }
  }
}
