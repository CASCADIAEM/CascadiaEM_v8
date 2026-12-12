import { describe, expect, it } from 'vitest';
import { deflateRawSync } from 'node:zlib';
import { extractKmzArchive } from '../modules/watchOfficer/kmzExtractor';
import {
  computeVectorFeaturesBounds,
  parseLocalKml,
} from '../modules/watchOfficer/localMapLibraryStore';
import {
  loadWatchReportMapDraft,
  saveWatchReportMapDraft,
} from '../modules/watchOfficer/reportMapAttachmentStore';
import { createDefaultMapAttachment } from '../modules/watchOfficer/ics201ReportModel';

function buildMinimalZip(entries: Array<{ name: string; data: Uint8Array; deflate?: boolean }>): ArrayBuffer {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const method = entry.deflate ? 8 : 0;
    const payload = entry.deflate ? new Uint8Array(deflateRawSync(entry.data)) : entry.data;

    // Local file header (30 bytes + name)
    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, method, true);
    lv.setUint32(18, payload.length, true);
    lv.setUint32(22, entry.data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lfh.set(nameBytes, 30);

    // Central directory header (46 bytes + name)
    const cdh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(10, method, true);
    cv.setUint32(20, payload.length, true);
    cv.setUint32(24, entry.data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    cdh.set(nameBytes, 46);

    localParts.push(lfh, payload);
    centralParts.push(cdh);
    offset += lfh.length + payload.length;
  }

  const cdStart = offset;
  const cdSize = centralParts.reduce((s, p) => s + p.length, 0);

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, cdStart, true);

  const all = [...localParts, ...centralParts, eocd];
  const total = all.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let cursor = 0;
  for (const part of all) {
    out.set(part, cursor);
    cursor += part.length;
  }
  return out.buffer;
}

describe('Map Attachment Formats (KMZ, Bounds & Persistent Draft Store)', () => {
  it('extracts deflate-compressed KMZ doc.kml, parses vector geometries, and computes bounds', async () => {
    const sampleKml = `<?xml version="1.0" encoding="UTF-8"?>
      <kml xmlns="http://www.opengis.net/kml/2.2">
        <Document>
          <Placemark>
            <name>Edmonds Staging Yard</name>
            <Point><coordinates>-122.3774,47.8107,0</coordinates></Point>
          </Placemark>
          <Placemark>
            <name>Shoreline Hazard Perimeter</name>
            <Polygon><outerBoundaryIs><LinearRing><coordinates>
              -122.39,47.75,0 -122.32,47.75,0 -122.32,47.78,0 -122.39,47.78,0 -122.39,47.75,0
            </coordinates></LinearRing></outerBoundaryIs></Polygon>
          </Placemark>
        </Document>
      </kml>`;

    const kmzBuffer = buildMinimalZip([
      { name: 'doc.kml', data: new TextEncoder().encode(sampleKml), deflate: true },
    ]);

    const extracted = await extractKmzArchive(kmzBuffer);
    expect(extracted.kmlTexts).toHaveLength(1);
    const features = parseLocalKml(extracted.kmlTexts[0], 'EdmondsKMZ');
    expect(features).toHaveLength(2);
    expect(features[0].geometryType).toBe('Point');
    expect(features[0].category).toBe('STAGING');
    expect(features[1].geometryType).toBe('Polygon');
    expect(features[1].category).toBe('HAZARD');

    const bounds = computeVectorFeaturesBounds(features);
    expect(bounds).not.toBeNull();
    expect(bounds![0]).toBeCloseTo(-122.39, 2);
    expect(bounds![1]).toBeCloseTo(47.75, 2);
    expect(bounds![2]).toBeCloseTo(-122.32, 2);
    expect(bounds![3]).toBeCloseTo(47.8107, 3);
  });

  it('extracts embedded PNG GroundOverlay image from a raster KMZ archive', async () => {
    // 1x1 valid PNG header bytes
    const pngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const kmzBuffer = buildMinimalZip([
      { name: 'files/overlay_sheet.png', data: pngBytes, deflate: false },
    ]);

    const extracted = await extractKmzArchive(kmzBuffer);
    expect(extracted.embeddedImageName).toBe('files/overlay_sheet.png');
    expect(extracted.embeddedImageDataUrl?.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('persists map attachment drafts independently for Live (0) and Exercise (1) modes', () => {
    const liveMap = {
      ...createDefaultMapAttachment(),
      enabled: true,
      title: 'Live Edmonds Outage Map',
      imageDataUrl: 'data:image/png;base64,AAAA',
    };
    const exerciseMap = {
      ...createDefaultMapAttachment(),
      enabled: true,
      title: 'Exercise Drill Tsunami Map',
      imageDataUrl: 'data:image/png;base64,BBBB',
    };

    saveWatchReportMapDraft(0, liveMap);
    saveWatchReportMapDraft(1, exerciseMap);

    expect(loadWatchReportMapDraft(0).title).toBe('Live Edmonds Outage Map');
    expect(loadWatchReportMapDraft(0).imageDataUrl).toBe('data:image/png;base64,AAAA');
    expect(loadWatchReportMapDraft(1).title).toBe('Exercise Drill Tsunami Map');
    expect(loadWatchReportMapDraft(1).imageDataUrl).toBe('data:image/png;base64,BBBB');
  });
});
