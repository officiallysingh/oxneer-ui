import type { ReactNode } from 'react';
import { Package, SearchX } from 'lucide-react';
import { Button, Skeleton } from '@oxneer/ui';

import { ListEmptyState } from '@/components/common/admin/ListEmptyState';

const SKELETON_WIDTHS = [
  ['46%', '62%'],
  ['38%', '54%'],
  ['52%', '40%'],
  ['34%', '58%'],
  ['44%', '48%'],
];

/** Placeholder rows while the list loads: a picture, two lines and the stock. */
export function ListingsListSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading listings" className="divide-y divide-border">
      {SKELETON_WIDTHS.map(([name, description], index) => (
        <div key={index} className="flex h-16 items-center gap-3 px-4">
          <Skeleton className="h-10 w-10 shrink-0 rounded-lg" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-2.5" style={{ width: name }} />
            <Skeleton className="h-2.5" style={{ width: description }} />
          </div>
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

interface ListingsEmptyStateProps {
  filtered: boolean;
  onClearFilters: () => void;
  /** The way to add a listing, for who may. */
  addAction: ReactNode;
}

/** Empty list: no listing at all, or none that the filters find. */
export function ListingsEmptyState({
  filtered,
  onClearFilters,
  addAction,
}: ListingsEmptyStateProps) {
  if (filtered) {
    return (
      <ListEmptyState
        icon={SearchX}
        title="No listing matches these filters"
        hint="Every phrase must be in the name, the description or a tag."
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
      icon={Package}
      title="No listings yet"
      hint="A listing is what an auction sells or buys."
      action={addAction}
    />
  );
}
