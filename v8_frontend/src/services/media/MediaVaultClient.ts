import { localLedger } from '../../db/localLedger';
import type { MediaAttachmentRecord } from '../../db/types';

export const LOCAL_API_BASE = 'http://127.0.0.1:5001';

export async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export interface UploadMediaInput {
  file: File;
  entityType: MediaAttachmentRecord['entity_type'];
  entityId: string;
  incidentId: string | null;
  caption: string;
  isProtectedTribalData: 0 | 1;
  isExercise: 0 | 1;
  actorId: string;
}

/**
 * Computes SHA-256 locally, streams binary to the encrypted NVMe vault API (/vault/media/),
 * and stores metadata ONLY in SQLite media_attachments (zero raw photo BLOBs in SQLite).
 */
export async function uploadMediaToVault(input: UploadMediaInput): Promise<MediaAttachmentRecord> {
  const tenantId = localLedger.getTenantId();
  const buffer = await input.file.arrayBuffer();
  const sha256Hash = await computeSha256Hex(buffer);
  const ext = (input.file.name.split('.').pop() || 'bin').replace(/[^a-z0-9]/gi, '').toLowerCase();

  let localVaultPath = `/vault/media/${tenantId}/${sha256Hash.slice(0, 2)}/${sha256Hash}.${ext}`;
  let thumbVaultPath: string | null = null;
  let syncStatus: 'LOCAL_QUEUED' | 'VAULT_STORED' = 'LOCAL_QUEUED';

  try {
    const formData = new FormData();
    formData.append('file', input.file);
    formData.append('tenant_id', tenantId);
    formData.append('sha256_hash', sha256Hash);
    formData.append('entity_type', input.entityType);
    formData.append('entity_id', input.entityId);

    const res = await fetch(`${LOCAL_API_BASE}/api/v1/media/upload`, {
      method: 'POST',
      body: formData,
    });
    if (res.ok) {
      const data = (await res.json()) as { local_vault_path: string; thumb_vault_path?: string | null };
      localVaultPath = data.local_vault_path;
      thumbVaultPath = data.thumb_vault_path ?? null;
      syncStatus = 'VAULT_STORED';
    }
  } catch {
    // Offline fallback: record metadata immediately with LOCAL_QUEUED status; no raw BLOB in SQLite
  }

  return localLedger.appendMediaAttachment({
    tenant_id: tenantId,
    incident_id: input.incidentId,
    is_exercise: input.isExercise,
    entity_type: input.entityType,
    entity_id: input.entityId,
    local_vault_path: localVaultPath,
    thumb_vault_path: thumbVaultPath,
    sha256_hash: sha256Hash,
    mime_type: input.file.type || 'application/octet-stream',
    byte_size: input.file.size,
    caption: input.caption.trim() || input.file.name,
    is_protected_tribal_data: input.isProtectedTribalData,
    sync_status: syncStatus,
    actor_id: input.actorId,
    source_type: 'Human-Verified',
  });
}
