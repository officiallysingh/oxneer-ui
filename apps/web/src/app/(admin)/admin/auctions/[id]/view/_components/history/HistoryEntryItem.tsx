import { ArrowRight } from 'lucide-react';

import { Pill } from '@/components/common/admin/Pill';
import { DateTime } from '@/components/common/DateTime';

import type { HistoryEntry, HistoryLine } from '../../_lib/history';

/** A value that is not there: before a first value, after a removed one. */
function Nothing() {
  return <span className="italic text-muted-foreground">not set</span>;
}

/** What a line says happened to its label's value. */
function LineValue({ line }: { line: HistoryLine }) {
  switch (line.kind) {
    case 'created':
    case 'deleted':
      return null;
    case 'set':
      return <span>{line.after}</span>;
    case 'added':
      return (
        <span>
          <span className="text-muted-foreground">Added: </span>
          {line.after}
        </span>
      );
    case 'removed':
      return (
        <span>
          <span className="text-muted-foreground">Removed: </span>
          {line.before}
        </span>
      );
    case 'changed':
      // A change the platform does not put in words: the label alone says that it changed.
      if (line.before === null && line.after === null) {
        return <span className="text-muted-foreground">Changed</span>;
      }
      return (
        <span>
          <span className="text-muted-foreground">{line.before ?? <Nothing />}</span>
          <ArrowRight aria-hidden className="mx-1.5 inline h-3.5 w-3.5 text-muted-foreground" />
          <span className="sr-only"> changed to </span>
          {line.after ?? <Nothing />}
        </span>
      );
  }
}

function LineItem({ line }: { line: HistoryLine }) {
  const isAboutTheRecord = line.kind === 'created' || line.kind === 'deleted';

  return (
    <li
      data-slot="history-line"
      data-kind={line.kind}
      className="grid gap-x-4 gap-y-0.5 text-sm sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]"
    >
      <span
        className={
          isAboutTheRecord ? 'font-semibold text-foreground' : 'text-[13px] text-muted-foreground'
        }
      >
        {line.label}
      </span>
      <span className="min-w-0 text-foreground [overflow-wrap:anywhere]">
        <LineValue line={line} />
      </span>
    </li>
  );
}

interface HistoryEntryItemProps {
  entry: HistoryEntry;
  /** The auction's own zone: a viewer elsewhere reads both times. */
  auctionZone: string;
}

/** One save: when it was made, by whom, and a line for each thing it changed. */
export function HistoryEntryItem({ entry, auctionZone }: HistoryEntryItemProps) {
  return (
    <li data-slot="history-entry" className="space-y-2 px-4 py-3">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
        <DateTime value={entry.at} auctionZone={auctionZone} className="font-medium" />
        {entry.byThePlatform ? (
          <Pill tone="muted">By the platform</Pill>
        ) : (
          <span className="text-muted-foreground">
            by <span className="font-medium text-foreground">{entry.author}</span>
          </span>
        )}
      </p>
      <ul className="space-y-1.5">
        {entry.lines.map((line) => (
          <LineItem key={line.key} line={line} />
        ))}
      </ul>
    </li>
  );
}
