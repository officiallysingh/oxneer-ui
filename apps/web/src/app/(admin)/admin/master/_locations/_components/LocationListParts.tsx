'use client';

import type { ReactNode } from 'react';
import { Plus, RefreshCw, SearchX, type LucideIcon } from 'lucide-react';
import { Button, Skeleton, cn } from '@oxneer/ui';

import ErrorAlert from '@/components/common/admin/ErrorAlert';
import { ListEmptyState } from '@/components/common/admin/ListEmptyState';
import { ProblemState } from '@/components/common/admin/ProblemState';
import Tip from '@/components/common/admin/Tip';

const LIST_FRAME = 'overflow-hidden rounded-xl border border-border bg-card';

/** The rows of a list of states, cities or areas, in one card. */
export function LocationList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul aria-label={label} className={cn(LIST_FRAME, 'divide-y divide-border')}>
      {children}
    </ul>
  );
}

/** Placeholder rows while a list loads. */
export function LocationListSkeleton({ what }: { what: string }) {
  return (
    <div
      aria-busy="true"
      aria-label={`Loading ${what}`}
      className={cn(LIST_FRAME, 'divide-y divide-border')}
    >
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="flex h-[52px] items-center gap-3 px-4 md:h-11">
          <Skeleton className="h-4 w-4 rounded" />
          <Skeleton className={cn('h-4', index % 3 === 0 ? 'w-44' : 'w-32')} />
          <Skeleton className="h-4 w-10" />
        </div>
      ))}
    </div>
  );
}

interface LocationHeaderActionsProps {
  onRefresh: () => void;
  isReading: boolean;
  /** The screen's "add" button; none for who may not add. */
  add: { label: string; onClick: () => void } | null;
}

/** What stands beside a screen's title: read again, and add. */
export function LocationHeaderActions({ onRefresh, isReading, add }: LocationHeaderActionsProps) {
  return (
    <div className="flex items-center gap-2">
      <Tip label="Refresh">
        <Button
          variant="outline"
          size="icon"
          onClick={onRefresh}
          disabled={isReading}
          aria-label="Refresh"
        >
          <RefreshCw className={cn(isReading && 'animate-spin')} />
        </Button>
      </Tip>
      {add && (
        <Button onClick={add.onClick}>
          <Plus />
          {add.label}
        </Button>
      )}
    </div>
  );
}

interface LocationsBodyProps {
  /** What the list hook answers about its read. */
  list: { problem: unknown; hasRowsReadBefore: boolean; isLoading: boolean; refresh: () => void };
  /** "list of states": what could not be read, and what loads. */
  what: string;
  children: ReactNode;
}

/** The list, or what stands for it: a problem with nothing read, or the skeleton. A later read that failed is said above the rows. */
export function LocationsBody({ list, what, children }: LocationsBodyProps) {
  if (list.problem && !list.hasRowsReadBefore) {
    return <ProblemState problem={list.problem} what={what} onRetry={list.refresh} />;
  }
  if (list.isLoading) return <LocationListSkeleton what={what} />;
  return (
    <>
      {Boolean(list.problem) && (
        <ErrorAlert message="The list could not be read again. It shows what was read last." />
      )}
      {children}
    </>
  );
}

interface LocationsEmptyStateProps {
  icon: LucideIcon;
  /** "states", "cities", "areas". */
  noun: string;
  /** What was searched for; empty when there is nothing at all. */
  searched: string;
  /** What the search looks at: "the name and the code". */
  searchLooksAt: string;
  onClearSearch: () => void;
  /** The screen's "add" button; none for who may not add. */
  add: { label: string; onClick: () => void } | null;
}

export function LocationsEmptyState({
  icon,
  noun,
  searched,
  searchLooksAt,
  onClearSearch,
  add,
}: LocationsEmptyStateProps) {
  return (
    <div className={LIST_FRAME}>
      {searched ? (
        <ListEmptyState
          icon={SearchX}
          title={`Nothing matches “${searched}”`}
          hint={`The search looks at ${searchLooksAt}.`}
          action={
            <Button variant="outline" size="sm" onClick={onClearSearch}>
              Clear search
            </Button>
          }
        />
      ) : (
        <ListEmptyState
          icon={icon}
          title={`No ${noun} yet`}
          hint="An address is picked from states, their cities and the cities' areas."
          action={
            add && (
              <Button size="sm" onClick={add.onClick}>
                <Plus />
                {add.label}
              </Button>
            )
          }
        />
      )}
    </div>
  );
}
