'use client';

import { Clock } from 'lucide-react';
import type { AuctionStatus } from '@oxneer/api';

import { AuctionStatusBadge } from '@/components/common/admin/AuctionStatusBadge';
import { Pill } from '@/components/common/admin/Pill';
import { statusNameOf } from '@/lib/auction/status';

interface PublicStatusBadgeProps {
  status: Pick<AuctionStatus, 'type'>;
  /** `sm` for cards, `md` for a page's header. */
  size?: 'sm' | 'md';
}

/**
 * The status of an auction as the public pages say it. "Published" is the auctioneer's word for
 * an auction that waits for its start; to someone who browses it is "Upcoming". Every other
 * status has the pill and the backend's word it has everywhere.
 */
export function PublicStatusBadge({ status, size = 'md' }: PublicStatusBadgeProps) {
  if (statusNameOf(status) !== 'PUBLISHED') {
    return <AuctionStatusBadge status={status} size={size} />;
  }
  return (
    <Pill tone="info" className={size === 'sm' ? 'gap-1 px-2' : 'h-7 px-3'}>
      <span data-slot="auction-status-badge" data-status="PUBLISHED" className="contents">
        <Clock className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} aria-hidden />
        Upcoming
      </span>
    </Pill>
  );
}
