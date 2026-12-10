import React, { useId, useState } from 'react';
import { Paperclip, ShieldAlert, CheckCircle2, Clock } from 'lucide-react';
import type { MediaAttachmentRecord } from '../../db/types';
import { uploadMediaToVault } from '../../services/media/MediaVaultClient';

interface MediaAttachmentStripProps {
  entityType: MediaAttachmentRecord['entity_type'];
  entityId: string;
  incidentId: string | null;
  attachments: MediaAttachmentRecord[];
  isExercise: 0 | 1;
  actorId: string;
}

export const MediaAttachmentStrip: React.FC<MediaAttachmentStripProps> = ({
  entityType,
  entityId,
  incidentId,
  attachments,
  isExercise,
  actorId,
}) => {
  const inputId = useId();
  const tribalId = useId();
  const [caption, setCaption] = useState('');
  const [isProtectedTribal, setIsProtectedTribal] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatusMsg('');
    try {
      const record = await uploadMediaToVault({
        file,
        entityType,
        entityId,
        incidentId,
        caption,
        isProtectedTribalData: isProtectedTribal ? 1 : 0,
        isExercise,
        actorId,
      });
      setCaption('');
      setIsProtectedTribal(false);
      setStatusMsg(`Recorded SHA-256 ${record.sha256_hash.slice(0, 12)}… (${record.sync_status})`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Attachment failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="border-t border-zinc-800 pt-3 mt-3 space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          aria-label="Attachment caption"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="Photo/doc caption..."
          className="eoc-input adaptive-control max-w-xs"
        />
        <label htmlFor={tribalId} className="inline-flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
          <input
            id={tribalId}
            type="checkbox"
            checked={isProtectedTribal}
            onChange={(e) => setIsProtectedTribal(e.target.checked)}
            className="h-4 w-4 accent-[#e0a905]"
          />
          <span>Tribal Protected</span>
        </label>
        <label
          htmlFor={inputId}
          className="eoc-button adaptive-control inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Paperclip size={14} aria-hidden="true" />
          <span>{uploading ? 'Hashing SHA-256...' : 'Attach to NVMe Vault'}</span>
        </label>
        <input
          id={inputId}
          type="file"
          onChange={handleFileChange}
          disabled={uploading}
          className="visually-hidden"
        />
      </div>

      {statusMsg && (
        <div role="status" aria-live="polite" className="text-xs font-mono text-zinc-300">
          {statusMsg}
        </div>
      )}

      {attachments.length > 0 && (
        <ul className="space-y-1.5" role="list">
          {attachments.map((att) => (
            <li
              key={att.id}
              className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono bg-zinc-900/70 border border-zinc-800 rounded px-2.5 py-1.5"
            >
              <span className="text-zinc-100">
                {att.caption} ({Math.max(1, Math.round(att.byte_size / 1024))} KB)
              </span>
              <div className="flex flex-wrap items-center gap-2 text-zinc-300">
                <span>SHA256:{att.sha256_hash.slice(0, 10)}</span>
                <span className="inline-flex items-center gap-1">
                  {att.sync_status === 'VAULT_STORED' ? (
                    <CheckCircle2 size={12} className="text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Clock size={12} className="text-[#e0a905]" aria-hidden="true" />
                  )}
                  <span>{att.sync_status}</span>
                </span>
                {att.is_protected_tribal_data === 1 && (
                  <span className="inline-flex items-center gap-1 text-purple-300">
                    <ShieldAlert size={12} aria-hidden="true" />
                    <span>REDACTED ON SHARED COP</span>
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
