import { Plus, SearchX, ShieldCheck } from 'lucide-react';
import { Button, Skeleton } from '@oxneer/ui';

import { ListEmptyState } from '@/components/common/admin/ListEmptyState';

const SKELETON_WIDTHS = [
  ['34%', '52%'],
  ['28%', '60%'],
  ['40%', '44%'],
  ['30%', '56%'],
  ['36%', '48%'],
];

/** Placeholder rows while the list loads. */
export function RolesListSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading roles" className="divide-y divide-border">
      {SKELETON_WIDTHS.map(([a, b], i) => (
        <div key={i} className="flex h-16 items-center gap-6 px-4">
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-2.5" style={{ width: a }} />
            <Skeleton className="h-2 w-1/4" />
          </div>
          <Skeleton className="hidden h-2.5 flex-1 md:block" style={{ maxWidth: b }} />
          <Skeleton className="h-5 w-24 rounded-full" />
        </div>
      ))}
    </div>
  );
}

interface RolesEmptyStateProps {
  query: string;
  onClearSearch: () => void;
  /** Opens the form for a new role, with the search text as its label. Left out for a viewer who may not create one. */
  onCreate?: (label?: string) => void;
}

/** Empty list: no roles at all, or none matching the search. */
export function RolesEmptyState({ query, onClearSearch, onCreate }: RolesEmptyStateProps) {
  const typed = query.trim();
  const suggested = typed ? typed.charAt(0).toUpperCase() + typed.slice(1) : '';

  return (
    <ListEmptyState
      icon={typed ? SearchX : ShieldCheck}
      title={typed ? `No roles match “${typed}”` : 'No roles yet'}
      hint={
        typed
          ? 'Search looks at the label, name and description.'
          : 'Roles bundle permissions so you can grant them to users in one step.'
      }
      action={
        <div className="flex flex-wrap justify-center gap-2">
          {typed && (
            <Button variant="outline" onClick={onClearSearch}>
              Clear search
            </Button>
          )}
          {onCreate && (
            <Button onClick={() => onCreate(suggested || undefined)}>
              <Plus />
              {typed ? `Create “${suggested}”` : 'New role'}
            </Button>
          )}
        </div>
      }
    />
  );
}
