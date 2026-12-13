import { escapeTemplateText } from '../sitrep/lockedTemplateEngine';
import { DEFAULT_REPORT_TIME_ZONE, formatReportDateTime24h } from './ics201ReportModel';

/**
 * Sovereign photo/media attachment metadata for Watch Reports.
 * Per AGENTS.md: never persist raw multi-MB photo BLOBs into SQLite/PowerSync rows;
 * keep vault reference paths (/vault/media/...) + SHA-256 hash metadata, with optional
 * bounded in-memory preview thumbnails for live/print rendering only.
 */
export interface ReportPhotoAttachment {
  id: string;
  caption: string;
  sourceAttribution: string;
  takenAtIso: string;
  /** Sovereign NVMe / vault media path or external URL reference */
  vaultRefPath: string;
  /** Optional external URL when referencing a partner/official agency image */
  referenceUrl?: string;
  /** First 16 hex characters of SHA-256 digest when hashed from a local file */
  sha256Prefix?: string;
  /** Bounded low-res thumbnail (<= 480px) used only for live preview / PDF printing */
  previewDataUrl?: string;
  /** File size metadata in KB (never stores raw file bytes in DB) */
  originalSizeKb?: number;
  verified: boolean;
}

export function sanitizeVaultFilename(rawName: string): string {
  const cleaned = (rawName || 'field-photo.jpg')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || 'field-photo.jpg';
}

export function isSafePhotoUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (trimmed.startsWith('/vault/media/') || trimmed.startsWith('/assets/')) return true;
  return false;
}

export async function computeShortSha256(buffer: ArrayBuffer): Promise<string | undefined> {
  try {
    if (typeof crypto === 'undefined' || !crypto.subtle) return undefined;
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return hex.slice(0, 16);
  } catch {
    return undefined;
  }
}

/**
 * Downscales a user-selected local image file into a bounded <= 480px JPEG preview thumbnail
 * and builds sovereign vault metadata (never persisting raw multi-MB BLOBs).
 */
export async function createPhotoAttachmentFromFile(
  file: File,
  defaults?: { caption?: string; sourceAttribution?: string; verified?: boolean }
): Promise<ReportPhotoAttachment> {
  const buffer = await file.arrayBuffer();
  const sha256Prefix = await computeShortSha256(buffer);
  const safeName = sanitizeVaultFilename(file.name);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const vaultRefPath = `/vault/media/${dateStamp}/${sha256Prefix ? `${sha256Prefix}-` : ''}${safeName}`;
  const originalSizeKb = Math.max(1, Math.round(file.size / 1024));

  let previewDataUrl: string | undefined;
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    try {
      previewDataUrl = await downscaleImageFileToThumbnail(file, 480, 0.78);
    } catch {
      previewDataUrl = undefined;
    }
  }

  return {
    id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    caption: (defaults?.caption || '').trim() || file.name.replace(/\.[^.]+$/, ''),
    sourceAttribution: (defaults?.sourceAttribution || '').trim() || 'Field / Watch Officer Upload',
    takenAtIso: new Date(file.lastModified || Date.now()).toISOString(),
    vaultRefPath,
    sha256Prefix,
    previewDataUrl,
    originalSizeKb,
    verified: defaults?.verified ?? true,
  };
}

function downscaleImageFileToThumbnail(
  file: File,
  maxWidth = 480,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Unable to decode selected image'));
    };
    img.src = objectUrl;
  });
}

export function createReferencedPhotoAttachment(params: {
  caption: string;
  sourceAttribution: string;
  referenceUrlOrPath: string;
  verified?: boolean;
}): ReportPhotoAttachment {
  const ref = params.referenceUrlOrPath.trim();
  const isHttp = /^https?:\/\//i.test(ref);
  return {
    id: `photo-ref-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    caption: params.caption.trim() || 'Referenced Field Photo',
    sourceAttribution: params.sourceAttribution.trim() || 'Watch Officer Desk',
    takenAtIso: new Date().toISOString(),
    vaultRefPath: isHttp ? `/vault/media/ref-${sanitizeVaultFilename(params.caption)}.url` : ref,
    referenceUrl: isHttp ? ref : undefined,
    verified: params.verified ?? true,
  };
}

/**
 * Builds WCAG 2.1 AA printable/preview HTML for attached or referenced report photos.
 * Uses responsive figure cards with bounded image dimensions so photos never clip or
 * break the fixed letter-portrait print layout.
 */
export function buildPhotoAttachmentsReportHtml(
  photos: ReadonlyArray<ReportPhotoAttachment> | undefined,
  timeZone: string = DEFAULT_REPORT_TIME_ZONE
): string {
  if (!photos || photos.length === 0) return '';

  const cardsHtml = photos
    .map((photo, idx) => {
      const displaySrc = isSafePhotoUrl(photo.previewDataUrl)
        ? photo.previewDataUrl
        : isSafePhotoUrl(photo.referenceUrl)
          ? photo.referenceUrl
          : null;
      const statusBadge = photo.verified
        ? '<span style="display:inline-block;padding:1px 5px;border-radius:3px;font-size:7pt;font-weight:800;background:#dcfce7;color:#14532d;border:1px solid #15803d;">VERIFIED</span>'
        : '<span style="display:inline-block;padding:1px 5px;border-radius:3px;font-size:7pt;font-weight:800;background:#fef3c7;color:#78350f;border:1px solid #b45309;">[UNCONFIRMED]</span>';
      const altText = `Photo ${idx + 1}: ${photo.caption}`;
      const imageHtml = displaySrc
        ? `<div class="photo-img-frame"><img src="${escapeTemplateText(displaySrc)}" alt="${escapeTemplateText(altText)}" loading="lazy" /></div>`
        : `<div class="photo-ref-placeholder">
            <div style="font-size:7.5pt;font-weight:800;color:#78350f;text-transform:uppercase;">Referenced Field Media</div>
            <div style="font-size:8.25pt;color:#0f172a;margin-top:2px;overflow-wrap:anywhere;">${escapeTemplateText(photo.referenceUrl || photo.vaultRefPath)}</div>
          </div>`;

      return `<figure class="photo-card">
        ${imageHtml}
        <figcaption class="photo-caption">
          <div style="margin-bottom:3px;">${statusBadge} <strong>Photo ${idx + 1}:</strong> ${escapeTemplateText(photo.caption)}</div>
          <div style="font-size:7.75pt;color:#334155;overflow-wrap:anywhere;">
            <strong>Source:</strong> ${escapeTemplateText(photo.sourceAttribution)} · <strong>Time:</strong> ${escapeTemplateText(formatReportDateTime24h(photo.takenAtIso, timeZone))}
          </div>
          <div style="font-size:7.25pt;color:#475569;overflow-wrap:anywhere;margin-top:2px;">
            <strong>Media Ref:</strong> ${escapeTemplateText(photo.referenceUrl || photo.vaultRefPath)}${
              photo.sha256Prefix ? ` · SHA-256: ${escapeTemplateText(photo.sha256Prefix)}` : ''
            }
          </div>
        </figcaption>
      </figure>`;
    })
    .join('\n');

  return `<section aria-labelledby="report-photos-heading" style="margin: 14px 0; max-width: 100%; box-sizing: border-box;">
    <h2 id="report-photos-heading">Field Photos &amp; Visual References (${photos.length})</h2>
    <div class="photo-attachments-grid">
      ${cardsHtml}
    </div>
  </section>`;
}

export function formatPhotoAttachmentsPlainText(
  photos: ReadonlyArray<ReportPhotoAttachment> | undefined,
  timeZone: string = DEFAULT_REPORT_TIME_ZONE
): string[] {
  if (!photos || photos.length === 0) return [];
  const lines = [
    `FIELD PHOTOS & VISUAL REFERENCES (${photos.length})`,
    '---------------------------------------------',
  ];
  photos.forEach((photo, idx) => {
    const tag = photo.verified ? 'VERIFIED' : '[UNCONFIRMED]';
    const ref = photo.referenceUrl || photo.vaultRefPath;
    lines.push(
      `${idx + 1}. [${tag}] ${photo.caption} — Source: ${photo.sourceAttribution} (${formatReportDateTime24h(photo.takenAtIso, timeZone)}) | Ref: ${ref}`
    );
  });
  lines.push('');
  return lines;
}
