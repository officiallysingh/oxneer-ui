'use client';

import { History as HistoryIcon, Loader2, RefreshCw } from 'lucide-react';
import type { Auction } from '@oxneer/api';
import { Button, Skeleton } from '@oxneer/ui';

import ErrorAlert from '@/components/common/admin/ErrorAlert';
import { ListEmptyState } from '@/components/common/admin/ListEmptyState';
import { ProblemState } from '@/components/common/admin/ProblemState';
import Tip from '@/components/common/admin/Tip';

import { useHistory, type History } from '../../_hooks/useHistory';
import { HistoryEntryItem } from './HistoryEntryItem';
import { HistorySubjectPicker } from './HistorySubjectPicker';

/** The places of a few entries, while the history is on its way. */
function HistorySkeleton() {
  return (
    <div role="status" aria-label="Reading the history" className="divide-y divide-border/40">
      {[2, 3, 1, 2].map((lines, entry) => (
        <div key={entry} className="space-y-2 px-4 py-3">
          <Skeleton className="h-4 w-56" />
          {Array.from({ length: lines }, (_, line) => (
            <Skeleton key={line} className="h-4 w-full max-w-xl" />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Under the entries: the way to older ones, or the word that there are none. */
function OlderEntries({ history }: { history: History }) {
  if (!history.hasOlder) {
    return (
      <p className="px-4 py-3 text-center text-xs text-muted-foreground">
        This is where the history begins.
      </p>
    );
  }
  return (
    <div className="flex justify-center px-4 py-3">
      <Button
        variant="outline"
        size="sm"
        onClick={history.showOlder}
        disabled={history.isReadingOlder}
      >
        {history.isReadingOlder && <Loader2 className="animate-spin" />}
        Show older changes
      </Button>
    </div>
  );
}

function Entries({ history, auctionZone }: { history: History; auctionZone: string }) {
  if (history.isLoading) return <HistorySkeleton />;
  if (history.problem) {
    return (
      <ProblemState
        problem={history.problem}
        what={`history of ${history.subject.record === 'auction' ? 'this auction' : history.subject.name}`}
        onRetry={history.readAgain}
      />
    );
  }
  if (history.entries.length === 0) {
    return (
      <ListEmptyState
        icon={HistoryIcon}
        title="No change is recorded"
        hint="Nothing was kept for this part of the auction."
      />
    );
  }
  return (
    <>
      <ol aria-label="Changes, the newest first" className="divide-y divide-border/40">
        {history.entries.map((entry) => (
          <HistoryEntryItem key={entry.key} entry={entry} auctionZone={auctionZone} />
        ))}
      </ol>
      <div className="border-t border-border/40">
        <OlderEntries history={history} />
      </div>
    </>
  );
}

/**
 * Who changed what and when: the auction's own history and, chosen above it, that of each step,
 * each policy and the item, for who may read it. The newest saves come first, older ones on
 * request; what the platform's own jobs did (the start, the close) is marked.
 */
export function HistoryTab({ auction }: { auction: Auction }) {
  const history = useHistory(auction);

  return (
    <div data-slot="history-tab" className="space-y-4">
      {history.isStale && (
        <ErrorAlert message="The history could not be read again. It shows what was read last." />
      )}
      <section aria-label="History" className="border border-border bg-card">
        <div className="flex items-end justify-between gap-3 border-b border-border px-4 py-3 sm:items-center">
          {history.subjects.length > 1 ? (
            <HistorySubjectPicker
              subjects={history.subjects}
              chosen={history.subject}
              onChoose={history.choose}
            />
          ) : (
            <h2 className="text-sm font-semibold text-foreground">Changes of the auction</h2>
          )}
          <Tip label="Read the history again">
            <Button
              variant="outline"
              size="icon"
              aria-label="Read the history again"
              onClick={history.readAgain}
              disabled={history.isReading}
            >
              <RefreshCw className={history.isReading ? 'animate-spin' : undefined} />
            </Button>
          </Tip>
        </div>
        <Entries history={history} auctionZone={auction.settings.timeZone} />
      </section>
    </div>
  );
}
