import React, { useRef, useState } from 'react';
import {
  BadgeCheck,
  Camera,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Link2,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import {
  createPhotoAttachmentFromFile,
  createReferencedPhotoAttachment,
  type ReportPhotoAttachment,
} from './reportAttachmentsModel';

interface ReportPhotoAttachmentsSectionProps {
  photos: ReportPhotoAttachment[];
  onChangePhotos: (next: ReportPhotoAttachment[]) => void;
  onNotice?: (message: string) => void;
}

export const ReportPhotoAttachmentsSection: React.FC<
  ReportPhotoAttachmentsSectionProps
> = ({ photos, onChangePhotos, onNotice }) => {
  // Collapsed by default so routine steady-state reporting stays uncluttered
  const [expanded, setExpanded] = useState(false);
  const [refCaption, setRefCaption] = useState('');
  const [refSource, setRefSource] = useState('Field Observer / Watch Desk');
  const [refUrlOrPath, setRefUrlOrPath] = useState('');
  const [refVerified, setRefVerified] = useState(true);
  const [isProcessingUpload, setIsProcessingUpload] = useState(false);
  const [errorNote, setErrorNote] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setErrorNote(null);
    setIsProcessingUpload(true);
    try {
      const added: ReportPhotoAttachment[] = [];
      for (const file of files.slice(0, 6)) {
        if (!file.type.startsWith('image/')) {
          setErrorNote(`Skipped "${file.name}" — only image files are supported for photo attachments.`);
          continue;
        }
        const attachment = await createPhotoAttachmentFromFile(file, {
          sourceAttribution: refSource.trim() || 'Field / Watch Officer Upload',
          verified: refVerified,
        });
        added.push(attachment);
      }
      if (added.length > 0) {
        onChangePhotos([...photos, ...added]);
        setExpanded(true);
        onNotice?.(
          `Attached ${added.length} field photo${added.length === 1 ? '' : 's'} using bounded preview thumbnail + sovereign /vault/media/ metadata.`
        );
      }
    } catch {
      setErrorNote('Could not process one or more selected image files.');
    } finally {
      setIsProcessingUpload(false);
    }
  };

  const handleAddReferencedPhoto = () => {
    setErrorNote(null);
    const trimmedRef = refUrlOrPath.trim();
    if (!trimmedRef) {
      setErrorNote('Enter a photo URL (https://...) or sovereign vault path (/vault/media/...).');
      return;
    }
    const created = createReferencedPhotoAttachment({
      caption: refCaption.trim() || 'Field Situation Photo',
      sourceAttribution: refSource.trim() || 'Watch Officer Desk',
      referenceUrlOrPath: trimmedRef,
      verified: refVerified,
    });
    onChangePhotos([...photos, created]);
    setRefCaption('');
    setRefUrlOrPath('');
    onNotice?.(`Added photo reference "${created.caption}" to report preview.`);
  };

  return (
    <section
      aria-labelledby="cem-report-photos-heading"
      className="cem-teams-surface rounded-xl p-3 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Camera size={16} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
          <h3
            id="cem-report-photos-heading"
            className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-[#f8fafc] m-0"
          >
            Field Photos &amp; Visual References
          </h3>
          <span
            className="cem-teams-status cem-teams-status--assigned px-2 py-0.5 text-[11px] font-extrabold"
            title="Number of field photos or visual media references attached to this report"
          >
            {photos.length} Attached
          </span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-controls="cem-report-photos-body"
          aria-label={
            expanded
              ? 'Hide Field Photos and Visual References container'
              : 'Show Field Photos and Visual References container'
          }
          title={
            expanded
              ? 'Hide Field Photos container (keeps attached photos in the report preview intact)'
              : 'Show Field Photos container to attach bounded thumbnails or vault/URL photo references'
          }
          className="cem-teams-btn-secondary px-2 py-1 rounded-md text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
        >
          {expanded ? (
            <>
              <ChevronUp size={13} aria-hidden="true" />
              <span>Hide</span>
            </>
          ) : (
            <>
              <ChevronDown size={13} aria-hidden="true" />
              <span>Show</span>
            </>
          )}
        </button>
      </div>

      {expanded && (
        <div id="cem-report-photos-body" className="space-y-3 pt-1 border-t border-[#2b3f66]/70">
          <p className="text-[11px] text-slate-300 m-0">
            Attach local photos (auto-downscaled to bounded thumbnails with SHA-256{' '}
            <code className="text-sky-200">/vault/media/</code> references — raw multi-MB BLOBs are
            never written to SQLite) or link official image URLs. Photos scale cleanly in live and
            print layouts without clipping.
          </p>

          <div className="cem-teams-subcard rounded-lg p-2.5 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileSelect}
                aria-label="Select local field photo files to attach"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isProcessingUpload}
                title="Select one or more local image files (downscaled thumbnail + vault SHA-256 metadata)"
                aria-label="Attach local photo file"
                className="eoc-button px-2.5 py-1.5 text-xs font-extrabold inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
              >
                <ImagePlus size={13} className="text-[#FBBF24]" aria-hidden="true" />
                <span>{isProcessingUpload ? 'Processing Photo...' : 'Attach Local Photo'}</span>
              </button>

              <label
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200 cursor-pointer"
                title="Uncheck if photo source is uncorroborated — automatically tags [UNCONFIRMED]"
              >
                <input
                  type="checkbox"
                  checked={refVerified}
                  onChange={(e) => setRefVerified(e.target.checked)}
                  className="w-4 h-4 accent-[#FBBF24] cursor-pointer"
                />
                <span>{refVerified ? 'Verified Source' : 'Tag [UNCONFIRMED]'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={refCaption}
                onChange={(e) => setRefCaption(e.target.value)}
                placeholder="Photo caption (e.g., SR-104 eastbound slide)"
                aria-label="Photo caption"
                className="eoc-input !py-2 !px-3 !text-base"
              />
              <input
                type="text"
                value={refSource}
                onChange={(e) => setRefSource(e.target.value)}
                placeholder="Source attribution (e.g., WSDOT / Field Team)"
                aria-label="Photo source attribution"
                className="eoc-input !py-2 !px-3 !text-base"
              />
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={refUrlOrPath}
                  onChange={(e) => setRefUrlOrPath(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddReferencedPhoto();
                    }
                  }}
                  placeholder="https://... or /vault/media/photo.jpg"
                  aria-label="Photo URL or vault path reference"
                  className="eoc-input !py-2 !px-3 !text-base min-w-0 flex-1"
                />
                <button
                  type="button"
                  onClick={handleAddReferencedPhoto}
                  title="Attach referenced photo URL or vault media path"
                  aria-label="Add photo reference"
                  className="cem-teams-btn-secondary px-2.5 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                >
                  <Link2 size={12} className="text-[#FBBF24]" aria-hidden="true" />
                  <span>Add Ref</span>
                </button>
              </div>
            </div>

            {errorNote && (
              <div
                role="status"
                className="cem-teams-leader-missing rounded px-2.5 py-1.5 text-[11px] font-bold flex items-center gap-1.5"
              >
                <AlertTriangle size={12} className="shrink-0" aria-hidden="true" />
                <span>{errorNote}</span>
              </div>
            )}
          </div>

          {photos.length > 0 && (
            <div
              role="list"
              aria-label="Attached report photos"
              className="grid grid-cols-1 sm:grid-cols-2 gap-2"
            >
              {photos.map((photo, idx) => (
                <article
                  key={photo.id}
                  role="listitem"
                  className="cem-teams-subcard rounded-lg p-2.5 flex items-start gap-2.5 min-w-0"
                >
                  {photo.previewDataUrl ? (
                    <img
                      src={photo.previewDataUrl}
                      alt={`Thumbnail for ${photo.caption}`}
                      className="w-16 h-16 rounded object-cover border border-[#355080] shrink-0 bg-[#0b1222]"
                    />
                  ) : (
                    <div
                      className="w-16 h-16 rounded border border-[#355080] bg-[#0b1222] flex items-center justify-center text-[#FBBF24] shrink-0"
                      aria-hidden="true"
                    >
                      <Camera size={20} />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <input
                      type="text"
                      value={photo.caption}
                      aria-label={`Edit caption for photo ${idx + 1}`}
                      onChange={(e) =>
                        onChangePhotos(
                          photos.map((p) =>
                            p.id === photo.id ? { ...p, caption: e.target.value } : p
                          )
                        )
                      }
                      className="eoc-input !py-1.5 !px-2.5 !text-base font-bold"
                    />
                    <div className="text-[10px] text-slate-300 break-all">
                      <strong>Source:</strong> {photo.sourceAttribution} ·{' '}
                      <span>{photo.referenceUrl || photo.vaultRefPath}</span>
                      {photo.sha256Prefix && <span> · SHA-256: {photo.sha256Prefix}</span>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          onChangePhotos(
                            photos.map((p) =>
                              p.id === photo.id ? { ...p, verified: !p.verified } : p
                            )
                          )
                        }
                        title="Toggle Verified vs. [UNCONFIRMED] status on this photo"
                        aria-label={
                          photo.verified
                            ? `Mark photo ${idx + 1} unconfirmed`
                            : `Mark photo ${idx + 1} verified`
                        }
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24] ${
                          photo.verified
                            ? 'cem-teams-compliance--verified'
                            : 'cem-teams-compliance--pending'
                        }`}
                      >
                        <BadgeCheck size={10} aria-hidden="true" />
                        <span>{photo.verified ? 'Verified' : '[UNCONFIRMED]'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onChangePhotos(photos.filter((p) => p.id !== photo.id))
                        }
                        title={`Remove photo "${photo.caption}" from this report`}
                        aria-label={`Remove photo ${idx + 1}: ${photo.caption}`}
                        className="cem-teams-btn-secondary px-2 py-0.5 rounded text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer text-red-200 hover:text-white focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                      >
                        <Trash2 size={10} aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
