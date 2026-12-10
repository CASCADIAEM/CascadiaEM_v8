import React from 'react';
import { Megaphone } from 'lucide-react';
import type { GeneralNoticeRecord } from '../../modules/eocOperations/eocOpsStore';

interface PinnedNoticeBannerProps {
  notice: GeneralNoticeRecord;
  canDismiss: boolean;
  onDismiss: (noticeId: string) => void;
}

export const PinnedNoticeBanner: React.FC<PinnedNoticeBannerProps> = ({
  notice,
  canDismiss,
  onDismiss,
}) => {
  return (
    <div
      role="region"
      aria-label="Pinned General EOC Notice"
      className="print:hidden bg-amber-950/90 border-b border-[#F59E0B]/60 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-100"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Megaphone size={16} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
        <span className="font-extrabold uppercase text-[#FBBF24] shrink-0">General Notice:</span>
        <span className="font-bold truncate">
          {notice.title} — {notice.body}
        </span>
      </div>
      {canDismiss && (
        <button
          type="button"
          onClick={() => onDismiss(notice.id)}
          className="eoc-button adaptive-control px-3 py-1 text-xs"
        >
          Dismiss Banner
        </button>
      )}
    </div>
  );
};
