import { ClipboardCheck, SearchX, Users } from 'lucide-react';
import { Button, Skeleton } from '@oxneer/ui';

import { ListEmptyState } from '@/components/common/admin/ListEmptyState';

const SKELETON_WIDTHS = [
  ['52%', '30%'],
  ['44%', '36%'],
  ['58%', '26%'],
  ['48%', '32%'],
];

/** Placeholder rows while the participants load. */
export function PeopleListSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading participants"
      className="divide-y divide-border"
    >
      {SKELETON_WIDTHS.map(([name, meta], index) => (
        <div key={index} className="flex h-16 items-center gap-3 px-4">
          <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-2.5" style={{ width: name }} />
            <Skeleton className="h-2.5" style={{ width: meta }} />
          </div>
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

interface PeopleEmptyStateProps {
  /** Why the list is empty: nobody at all, nothing in the review queue, or nothing for the filters. */
  reason: 'nobody' | 'nothing-to-review' | 'no-match';
  onClearFilters: () => void;
}

export function PeopleEmptyState({ reason, onClearFilters }: PeopleEmptyStateProps) {
  if (reason === 'nothing-to-review') {
    return (
      <ListEmptyState
        icon={ClipboardCheck}
        title="Nothing is waiting for review"
        hint="A step a participant submits for your confirmation appears here."
        action={
          <Button variant="outline" onClick={onClearFilters}>
            Show all participants
          </Button>
        }
      />
    );
  }
  if (reason === 'no-match') {
    return (
      <ListEmptyState
        icon={SearchX}
        title="No participants match these filters"
        hint="Try removing a search term or filter, or check the spelling."
        action={
          <Button variant="outline" onClick={onClearFilters}>
            Clear all filters
          </Button>
        }
      />
    );
  }
  return (
    <ListEmptyState
      icon={Users}
      title="No participants yet"
      hint="People who are invited or join the auction appear here."
    />
  );
}
