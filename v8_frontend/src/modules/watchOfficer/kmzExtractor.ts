/**
 * Zero-dependency browser & Node KMZ (ZIP) extractor.
 * Parses standard ZIP Central Directory entries, inflates stored (method 0) and
 * deflate (method 8) payloads using Web DecompressionStream, and returns:
 *   - combined KML text (doc.kml prioritized) for vector overlay parsing
 *   - optional embedded raster GroundOverlay image data URL (PNG/JPG/WebP)
 */

export interface ExtractedKmzContent {
  kmlTexts: string[];
  embeddedImageDataUrl: string | null;
  embeddedImageName: string | null;
  entryNames: string[];
}

const EOCD_SIG = 0x06054b50;
const CDH_SIG = 0x02014b50;
const LFH_SIG = 0x04034b50;

async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream is unavailable in this runtime.');
  }
  const stream = new DecompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  const payload = new Uint8Array(compressed.byteLength);
  payload.set(compressed);
  const writePromise = writer.write(payload).then(() => writer.close());

  const chunks: Uint8Array[] = [];
  const reader = stream.readable.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  await writePromise;

  const totalLen = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function imageMimeFromPath(name: string): string | null {
  const lower = name.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  return null;
}

export async function extractKmzArchive(buffer: ArrayBuffer): Promise<ExtractedKmzContent> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  // Locate End of Central Directory record (scans backwards up to 64 KiB + 22 bytes)
  const minOffset = Math.max(0, bytes.length - 65557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === EOCD_SIG) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Invalid KMZ archive: ZIP End of Central Directory not found.');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  const decoder = new TextDecoder('utf-8');
  const kmlEntries: Array<{ name: string; text: string }> = [];
  const entryNames: string[] = [];
  let bestImage: { name: string; mime: string; bytes: Uint8Array } | null = null;

  let cursor = cdOffset;
  for (let idx = 0; idx < totalEntries && cursor + 46 <= bytes.length; idx++) {
    if (view.getUint32(cursor, true) !== CDH_SIG) break;

    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);

    const nameBytes = bytes.subarray(cursor + 46, cursor + 46 + nameLen);
    const entryName = decoder.decode(nameBytes);
    entryNames.push(entryName);

    cursor += 46 + nameLen + extraLen + commentLen;

    if (entryName.endsWith('/') || compressedSize === 0) continue;

    const isKml = entryName.toLowerCase().endsWith('.kml');
    const imgMime = imageMimeFromPath(entryName);
    if (!isKml && !imgMime) continue;

    if (localHeaderOffset + 30 > bytes.length) continue;
    if (view.getUint32(localHeaderOffset, true) !== LFH_SIG) continue;

    const lfhNameLen = view.getUint16(localHeaderOffset + 26, true);
    const lfhExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > bytes.length) continue;

    const compressedSlice = bytes.subarray(dataStart, dataEnd);
    let contentBytes: Uint8Array;
    if (method === 0) {
      contentBytes = compressedSlice;
    } else if (method === 8) {
      contentBytes = await inflateRaw(compressedSlice);
    } else {
      continue;
    }

    if (isKml) {
      kmlEntries.push({ name: entryName, text: decoder.decode(contentBytes) });
    } else if (imgMime) {
      if (!bestImage || contentBytes.byteLength > bestImage.bytes.byteLength) {
        bestImage = { name: entryName, mime: imgMime, bytes: contentBytes };
      }
    }
  }

  // Prioritize doc.kml first when multiple KML documents exist inside the KMZ
  kmlEntries.sort((a, b) => {
    const aDoc = /(^|\/)doc\.kml$/i.test(a.name) ? 0 : 1;
    const bDoc = /(^|\/)doc\.kml$/i.test(b.name) ? 0 : 1;
    return aDoc - bDoc;
  });

  return {
    kmlTexts: kmlEntries.map((e) => e.text),
    embeddedImageDataUrl: bestImage
      ? `data:${bestImage.mime};base64,${bytesToBase64(bestImage.bytes)}`
      : null,
    embeddedImageName: bestImage ? bestImage.name : null,
    entryNames,
  };
}
