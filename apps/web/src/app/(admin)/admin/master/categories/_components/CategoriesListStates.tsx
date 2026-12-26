import Link from 'next/link';
import { Plus, SearchX, Tag } from 'lucide-react';
import { Button, Skeleton } from '@oxneer/ui';

import { ListEmptyState } from '@/components/common/admin/ListEmptyState';

import { categoryHref } from '../_lib/category-actions';

/** The grid of the list: one column on a phone, three on a wide screen. */
export const CATEGORY_GRID = 'grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3';

/** Placeholder cards while the categories load. */
export function CategoriesListSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading categories" className={CATEGORY_GRID}>
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center gap-3 p-4">
            <Skeleton className="h-12 w-12 rounded-lg" />
            <Skeleton className="h-4 w-2/5" />
          </div>
          <div className="border-t border-border bg-muted/20 px-4 py-3.5">
            <Skeleton className="h-3 w-28" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface CategoriesEmptyStateProps {
  /** What was searched for; empty when there is no category at all. */
  query: string;
  onClearSearch: () => void;
  /** Whether the viewer may add a category: only then the empty list offers it. */
  mayAdd: boolean;
}

export function CategoriesEmptyState({ query, onClearSearch, mayAdd }: CategoriesEmptyStateProps) {
  const searched = query.trim();

  return (
    <div className="rounded-xl border border-border bg-card">
      {searched ? (
        <ListEmptyState
          icon={SearchX}
          title={`Nothing matches “${searched}”`}
          hint="The search looks at the names of categories and sub-categories."
          action={
            <Button variant="outline" size="sm" onClick={onClearSearch}>
              Clear search
            </Button>
          }
        />
      ) : (
        <ListEmptyState
          icon={Tag}
          title="No categories yet"
          hint="Listings and auctions are filed under a sub-category of a category."
          action={
            mayAdd && (
              <Button asChild size="sm">
                <Link href={categoryHref.new}>
                  <Plus />
                  Add category
                </Link>
              </Button>
            )
          }
        />
      )}
    </div>
  );
}
