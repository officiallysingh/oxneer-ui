'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  ChevronDown,
  ChevronUp,
  Loader2,
  Play,
} from 'lucide-react';
import { labelOf, type AuctionAttention } from '@oxneer/api';
import { Button } from '@oxneer/ui';

import { AuctionStatusBadge } from '@/components/common/admin/AuctionStatusBadge';
import { Pill } from '@/components/common/admin/Pill';
import { TextAction } from '@/components/common/admin/TextAction';
import { useSession } from '@/hooks/useSession';
import { useViewerTimeZone } from '@/hooks/useViewerTimeZone';
import { formatDateTime } from '@/lib/format';

import type { AuctionsAttention } from '../../_hooks/useAuctionAttention';
import {
  attentionActions,
  attentionKeyOf,
  decisionPathOf,
  type AttentionAction,
} from '../../_lib/attention';
import { auctionTitle } from '../../_lib/auction-display';

/** An entry that names its auction: the only kind the block can act on. */
export type AttentionEntry = AuctionAttention & { auctionId: string };

interface NeedsAttentionProps {
  attention: AuctionsAttention;
  /** The auctions an action runs on at the moment. */
  busyIds: ReadonlySet<string>;
  onRun: (entry: AttentionEntry) => void;
  onCancel: (entry: AttentionEntry) => void;
}

const HEADING_ID = 'needs-attention-heading';
const ENTRIES_ID = 'needs-attention-entries';
/**
 * The entries shown until the person asks for the others. An entry is about 120 px high, so a
 * dozen of them would put the list, which the page is for, two screens down; and the block would
 * push the rows away under the pointer each time an entry comes or goes.
 */
export const SHOWN_AT_FIRST = 3;

/**
 * The auctions something should have happened to by now, above the list. A warning, not a daily
 * work list: normally nothing waits, and then the block is not there at all.
 */
export function NeedsAttention({ attention, busyIds, onRun, onCancel }: NeedsAttentionProps) {
  const [showsAll, setShowsAll] = useState(false);
  const entries = attention.entries.filter((entry): entry is AttentionEntry => !!entry.auctionId);

  if (attention.problem) {
    return (
      <p className="text-xs text-muted-foreground" role="alert" data-slot="needs-attention-unread">
        Whether an auction needs attention could not be read.{' '}
        <TextAction onClick={attention.readAgain}>Try again</TextAction>
      </p>
    );
  }
  if (entries.length === 0) return null;

  const hasMore = entries.length > SHOWN_AT_FIRST;
  // The platform's order: what it lists first is shown first.
  const shown = showsAll ? entries : entries.slice(0, SHOWN_AT_FIRST);

  return (
    <section
      aria-labelledby={HEADING_ID}
      data-slot="needs-attention"
      className="overflow-hidden rounded-lg border border-warning/40 bg-card"
    >
      <header className="flex items-center gap-2 border-b border-warning/40 bg-warning/10 px-4 py-2.5">
        <AlertTriangle className="h-4 w-4 shrink-0 text-warning" aria-hidden />
        <h2 id={HEADING_ID} className="font-display text-sm font-semibold text-foreground">
          Needs attention
        </h2>
        <span className="text-xs tabular-nums text-muted-foreground">
          {entries.length} {entries.length === 1 ? 'auction' : 'auctions'}
        </span>
      </header>
      <ul id={ENTRIES_ID} className="divide-y divide-border">
        {shown.map((entry) => (
          <AttentionItem
            key={attentionKeyOf(entry)}
            entry={entry}
            busy={busyIds.has(entry.auctionId)}
            onRun={onRun}
            onCancel={onCancel}
          />
        ))}
      </ul>
      {hasMore && (
        <div className="border-t border-border px-2 py-1.5">
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={showsAll}
            aria-controls={ENTRIES_ID}
            onClick={() => setShowsAll((all) => !all)}
          >
            {showsAll ? <ChevronUp /> : <ChevronDown />}
            {showsAll ? `Show the first ${SHOWN_AT_FIRST}` : `Show all ${entries.length}`}
          </Button>
        </div>
      )}
    </section>
  );
}

interface AttentionItemProps {
  entry: AttentionEntry;
  busy: boolean;
  onRun: (entry: AttentionEntry) => void;
  onCancel: (entry: AttentionEntry) => void;
}

function AttentionItem({ entry, busy, onRun, onCancel }: AttentionItemProps) {
  const { viewer } = useSession();
  const viewerZone = useViewerTimeZone();
  const title = auctionTitle(entry);
  const actions = attentionActions(entry, viewer);

  return (
    <li className="flex flex-col gap-2 px-4 py-3" data-slot="needs-attention-entry">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <Link
          href={`/admin/auctions/${entry.auctionId}/view`}
          className="min-w-0 truncate text-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:underline"
        >
          {title}
        </Link>
        {entry.referenceId && (
          <span className="font-mono text-xs text-muted-foreground">{entry.referenceId}</span>
        )}
        {entry.status && <AuctionStatusBadge status={{ type: entry.status }} size="sm" />}
        {entry.reason && (
          <Pill tone="warning" dot>
            {labelOf(entry.reason)}
          </Pill>
        )}
        {entry.overdueSince && (
          <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
            since {formatDateTime(entry.overdueSince, viewerZone)}
          </span>
        )}
      </div>
      {entry.message && <p className="max-w-3xl text-sm text-muted-foreground">{entry.message}</p>}
      {actions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {actions.map((action) => (
            <AttentionButton
              key={action}
              action={action}
              entry={entry}
              title={title}
              busy={busy}
              onRun={onRun}
              onCancel={onCancel}
            />
          ))}
        </div>
      )}
    </li>
  );
}

function AttentionButton({
  action,
  entry,
  title,
  busy,
  onRun,
  onCancel,
}: AttentionItemProps & { action: AttentionAction; title: string }) {
  if (action === 'run') {
    return (
      <Button
        size="sm"
        onClick={() => onRun(entry)}
        disabled={busy}
        aria-label={`Run “${title}” now`}
      >
        {busy ? <Loader2 className="animate-spin" /> : <Play />}
        Run it now
      </Button>
    );
  }
  if (action === 'cancel') {
    return (
      <Button
        size="sm"
        variant="outline"
        onClick={() => onCancel(entry)}
        disabled={busy}
        aria-label={`Cancel “${title}”`}
      >
        <Ban />
        Cancel auction…
      </Button>
    );
  }
  return (
    <Button size="sm" variant="outline" asChild>
      <Link href={decisionPathOf(entry)}>
        {entry.stepName ? `Decide on “${entry.stepName}”` : 'Open the participants'}
        <ArrowRight />
      </Link>
    </Button>
  );
}
