'use client';

import {
  Activity,
  Ban,
  CheckCheck,
  CircleSlash,
  Clock,
  FileEdit,
  Hourglass,
  Info,
  Send,
  Trophy,
  UserX,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@oxneer/ui';
import type { AuctionStatus, AuctionStatusName } from '@oxneer/api';

import { statusLabelOf, statusNameOf } from '@/lib/auction/status';

import { formatLabel, resolveStr } from './format';
import { Pill, type PillTone } from './Pill';

interface StatusLook {
  tone: PillTone;
  icon: LucideIcon;
  /** Pulse the icon to draw the eye to a status that is happening now. */
  pulse?: boolean;
}

/**
 * How each of the ten statuses looks, on every screen that shows an auction.
 *
 * Tones follow DESIGN.md. What is still to come is `info`. LIVE is `success` with a pulsing icon:
 * the one status that needs eyes now. CLOSED is `warning`: it is no ending, the award waits for
 * the auctioneer's decision. Of the endings, the two with a winner are `success`, the two that
 * someone has to answer for (called off, the winner defaulted) are `destructive`, and FAILED,
 * which ended with nobody awarded, goes quiet. The icon tells statuses of one tone apart.
 */
const STATUS_LOOK: Record<AuctionStatusName, StatusLook> = {
  DRAFT: { tone: 'muted', icon: FileEdit },
  SCHEDULED: { tone: 'info', icon: Clock },
  PUBLISHED: { tone: 'info', icon: Send },
  LIVE: { tone: 'success', icon: Activity, pulse: true },
  CLOSED: { tone: 'warning', icon: Hourglass },
  AWARDED: { tone: 'success', icon: Trophy },
  SETTLED: { tone: 'success', icon: CheckCheck },
  CANCELLED: { tone: 'destructive', icon: Ban },
  FAILED: { tone: 'outline', icon: CircleSlash },
  UNFULFILLED: { tone: 'destructive', icon: UserX },
};

/** A status this version does not know: shown by its name, without a meaning of its own. */
const UNKNOWN_LOOK: StatusLook = { tone: 'muted', icon: Info };

type BadgeSize = 'sm' | 'md';

interface StatusPillProps {
  name: string;
  label: string;
  size: BadgeSize;
  showIcon: boolean;
}

function StatusPill({ name, label, size, showIcon }: StatusPillProps) {
  const look = STATUS_LOOK[name as AuctionStatusName] ?? UNKNOWN_LOOK;
  const Icon = look.icon;

  return (
    <Pill tone={look.tone} className={cn(size === 'sm' ? 'gap-1 px-2' : 'h-7 px-3')}>
      <span data-slot="auction-status-badge" data-status={name} className="contents">
        {showIcon && (
          <Icon
            className={cn(
              size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5',
              look.pulse && 'motion-safe:animate-pulse',
            )}
            aria-hidden
          />
        )}
        {label}
      </span>
    </Pill>
  );
}

interface AuctionStatusBadgeProps {
  /**
   * The auction's `status`, as any of its views gives it. Only its `type` is read, so a list
   * that has the plain status without the time it changed at gives `{ type }`.
   */
  status: Pick<AuctionStatus, 'type'>;
  /** `sm` for table cells and cards, `md` for a page's header. */
  size?: BadgeSize;
  showIcon?: boolean;
}

/** The status of an auction as a pill, with the backend's own word for it. */
export function AuctionStatusBadge({
  status,
  size = 'md',
  showIcon = true,
}: AuctionStatusBadgeProps) {
  return (
    <StatusPill
      name={statusNameOf(status)}
      label={statusLabelOf(status)}
      size={size}
      showIcon={showIcon}
    />
  );
}

/**
 * The badge for the screens that still read an auction through the legacy client, where the
 * status is untyped. Their tracks move them to `AuctionStatusBadge`; T00-90 deletes this.
 */
export function StatusBadge({
  value,
  size = 'md',
  showIcon = true,
}: {
  value?: unknown;
  size?: BadgeSize;
  showIcon?: boolean;
}) {
  const name = resolveStr(value);
  if (!name) return <span className="text-xs text-muted-foreground">—</span>;
  return <StatusPill name={name} label={formatLabel(name)} size={size} showIcon={showIcon} />;
}
