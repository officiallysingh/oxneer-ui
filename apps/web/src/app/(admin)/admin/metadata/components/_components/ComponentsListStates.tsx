import Link from 'next/link';
import { Plus, Puzzle, SearchX } from 'lucide-react';
import { Button, Skeleton } from '@oxneer/ui';

import { ListEmptyState } from '@/components/common/admin/ListEmptyState';

import { componentHref } from '../_lib/component-actions';

const SKELETON_WIDTHS = [
  ['30%', '58%'],
  ['24%', '46%'],
  ['36%', '52%'],
  ['28%', '40%'],
  ['32%', '60%'],
];

/** Placeholder rows while the list loads. */
export function ComponentsListSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading components" className="divide-y divide-border">
      {SKELETON_WIDTHS.map(([name, fields], index) => (
        <div key={index} className="flex h-16 items-center gap-6 px-4">
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-2.5" style={{ width: name }} />
            <Skeleton className="h-2 w-1/3" />
          </div>
          <Skeleton className="hidden h-2.5 flex-1 md:block" style={{ maxWidth: fields }} />
          <Skeleton className="hidden h-5 w-20 rounded-full md:block" />
        </div>
      ))}
    </div>
  );
}

interface ComponentsEmptyStateProps {
  /** What the list was searched with. Empty when it was not searched. */
  searched: string;
  onClearSearch: () => void;
  /** Whether the viewer may create a component. */
  mayAdd: boolean;
}

/** Empty list: no component at all, or none the search finds. */
export function ComponentsEmptyState({
  searched,
  onClearSearch,
  mayAdd,
}: ComponentsEmptyStateProps) {
  if (searched) {
    return (
      <ListEmptyState
        icon={SearchX}
        title={`No component matches “${searched}”`}
        hint="The search looks at the name, the description and the tags, each word as it is typed."
        action={
          <Button variant="outline" onClick={onClearSearch}>
            Clear search
          </Button>
        }
      />
    );
  }

  return (
    <ListEmptyState
      icon={Puzzle}
      title="No components yet"
      hint="A component keeps fields under one name, to be put into catalogues and forms."
      action={
        mayAdd ? (
          <Button asChild>
            <Link href={componentHref.new}>
              <Plus />
              New component
            </Link>
          </Button>
        ) : undefined
      }
    />
  );
}
