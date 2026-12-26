import { CheckCircle2, KeyRound, SearchX } from 'lucide-react';
import { Button, Skeleton } from '@oxneer/ui';

import { ListEmptyState } from '@/components/common/admin/ListEmptyState';

const SKELETON_WIDTHS = ['34%', '28%', '40%', '30%', '36%', '26%'];

/** Placeholder rows while permissions load. */
export function PermissionsListSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading permissions"
      className="divide-y divide-border rounded-lg border border-border bg-card"
    >
      {SKELETON_WIDTHS.map((width, index) => (
        <div key={index} className="flex h-14 items-center gap-6 px-5">
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-2.5" style={{ width }} />
            <Skeleton className="h-2 w-1/5" />
          </div>
          <Skeleton className="hidden h-2.5 flex-1 md:block" />
          <Skeleton className="hidden h-5 w-24 rounded-full md:block" />
        </div>
      ))}
    </div>
  );
}

/** `no-results`: the search finds nothing. `none`: nothing was read. `all-used`: every permission is in a role. */
type EmptyKind = 'no-results' | 'none' | 'all-used';

interface PermissionsEmptyStateProps {
  kind: EmptyKind;
  query: string;
  onClearSearch: () => void;
}

/** The list with nothing to show. It offers no "add": permissions are part of the platform. */
export function PermissionsEmptyState({ kind, query, onClearSearch }: PermissionsEmptyStateProps) {
  const content = {
    'no-results': {
      icon: SearchX,
      title: `No permissions match “${query.trim()}”`,
      hint: 'Search covers the label, name and description in every resource group.',
    },
    none: {
      icon: KeyRound,
      title: 'No permissions to show',
      hint: 'Permissions are the individual actions that roles are built from.',
    },
    'all-used': {
      icon: CheckCircle2,
      title: 'Every permission is in a role',
      hint: 'There is none that only a user can be given directly.',
    },
  }[kind];

  return (
    <div className="rounded-lg border border-border bg-card">
      <ListEmptyState
        icon={content.icon}
        title={content.title}
        hint={content.hint}
        action={
          kind === 'no-results' && (
            <Button variant="outline" size="sm" onClick={onClearSearch}>
              Clear search
            </Button>
          )
        }
      />
    </div>
  );
}
