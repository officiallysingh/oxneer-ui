import Link from 'next/link';
import { Plus, SearchX, type LucideIcon } from 'lucide-react';
import { Button, Skeleton } from '@oxneer/ui';

import { ListEmptyState } from '@/components/common/admin/ListEmptyState';

const SKELETON_WIDTHS = [
  ['30%', '58%'],
  ['24%', '46%'],
  ['36%', '52%'],
  ['28%', '40%'],
  ['32%', '60%'],
];

/** Placeholder rows while the list loads. `many` is what the rows are: "components". */
export function TemplateListSkeleton({ many }: { many: string }) {
  return (
    <div aria-busy="true" aria-label={`Loading ${many}`} className="divide-y divide-border">
      {SKELETON_WIDTHS.map(([name, second], index) => (
        <div key={index} className="flex h-16 items-center gap-6 px-4">
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-2.5" style={{ width: name }} />
            <Skeleton className="h-2 w-1/3" />
          </div>
          <Skeleton className="hidden h-2.5 flex-1 md:block" style={{ maxWidth: second }} />
          <Skeleton className="hidden h-5 w-20 rounded-full md:block" />
        </div>
      ))}
    </div>
  );
}

/** The link that begins a new template. */
export interface AddLink {
  href: string;
  label: string;
}

export function AddButton({ add, className }: { add: AddLink; className?: string }) {
  return (
    <Button asChild className={className}>
      <Link href={add.href}>
        <Plus />
        {add.label}
      </Link>
    </Button>
  );
}

interface TemplatesEmptyStateProps {
  /** What the list was searched with. Empty when it was not searched. */
  searched: string;
  onClearSearch: () => void;
  /** What the rows are, one and several: "component", "components". */
  one: string;
  many: string;
  icon: LucideIcon;
  /** What such a template is for, said when there is none yet. */
  hint: string;
  /** Left out for who may not create one. */
  add?: AddLink;
}

/** Empty list: no template at all, or none the search finds. */
export function TemplatesEmptyState({
  searched,
  onClearSearch,
  one,
  many,
  icon,
  hint,
  add,
}: TemplatesEmptyStateProps) {
  if (searched) {
    return (
      <ListEmptyState
        icon={SearchX}
        title={`No ${one} matches “${searched}”`}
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
      icon={icon}
      title={`No ${many} yet`}
      hint={hint}
      action={add ? <AddButton add={add} /> : undefined}
    />
  );
}
