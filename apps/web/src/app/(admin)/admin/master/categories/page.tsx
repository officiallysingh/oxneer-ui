'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus, RefreshCw } from 'lucide-react';
import { Button, cn } from '@oxneer/ui';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';
import ErrorAlert from '@/components/common/admin/ErrorAlert';
import PageHeader from '@/components/common/admin/PageHeader';
import { ProblemState } from '@/components/common/admin/ProblemState';
import { QuickSearchInput } from '@/components/common/admin/QuickSearchInput';
import Tip from '@/components/common/admin/Tip';

import {
  CategoriesEmptyState,
  CategoriesListSkeleton,
  CATEGORY_GRID,
} from './_components/CategoriesListStates';
import { CategoryCard, type CategoryCardHandlers } from './_components/CategoryCard';
import { useCategoriesList } from './_hooks/useCategoriesList';
import { useCategoryActions } from './_hooks/useCategoryActions';
import { useCategoryActionStates } from './_hooks/useCategoryActionStates';
import {
  categoryHref,
  deleteCategoryWarning,
  deleteSubCategoryWarning,
} from './_lib/category-actions';
import {
  countSubCategories,
  isFoundBySubCategory,
  searchedTree,
  type CategoryRow,
  type SubCategoryRow,
} from './_lib/category-tree';

/** What the delete confirmation is open for. */
type Deleting =
  { kind: 'category'; row: CategoryRow } | { kind: 'subCategory'; row: SubCategoryRow };

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export default function CategoriesPage() {
  const list = useCategoriesList();
  const actions = useCategoryActionStates();
  const { deleteCategory, deleteSubCategory } = useCategoryActions();
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [deleting, setDeleting] = useState<Deleting | null>(null);

  const shown = searchedTree(list.tree, query);
  const toggle = (id: string) =>
    setExpanded((before) => {
      const next = new Set(before);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const handlers: CategoryCardHandlers = {
    onDelete: (row) => setDeleting({ kind: 'category', row }),
    onDeleteSubCategory: (row) => setDeleting({ kind: 'subCategory', row }),
  };

  const confirmDelete = () => {
    if (deleting?.kind === 'category') void deleteCategory(deleting.row);
    if (deleting?.kind === 'subCategory') void deleteSubCategory(deleting.row);
    setDeleting(null);
  };

  const counts = `${plural(list.tree.length, 'category', 'categories')}, ${plural(countSubCategories(list.tree), 'sub-category', 'sub-categories')}`;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Categories"
        description={
          list.isLoading
            ? 'What listings and auctions are filed under'
            : `What listings and auctions are filed under · ${counts}`
        }
        actions={
          <div className="flex items-center gap-2">
            <Tip label="Refresh">
              <Button
                variant="outline"
                size="icon"
                onClick={list.refresh}
                disabled={list.isReading}
                aria-label="Refresh"
              >
                <RefreshCw className={cn(list.isReading && 'animate-spin')} />
              </Button>
            </Tip>
            {actions.mayAddCategory && (
              <Button asChild>
                <Link href={categoryHref.new}>
                  <Plus />
                  Add category
                </Link>
              </Button>
            )}
          </div>
        }
      />

      <QuickSearchInput
        value={query}
        onChange={setQuery}
        placeholder="Search categories and sub-categories"
        ariaLabel="Search categories"
        shortcutKey="/"
        className="max-w-[520px]"
      />

      {list.problem && list.hasRowsReadBefore && (
        <ErrorAlert message="The list could not be read again. It shows what was read last." />
      )}

      <CategoriesBody list={list}>
        {shown.length === 0 ? (
          <CategoriesEmptyState
            query={query}
            onClearSearch={() => setQuery('')}
            mayAdd={actions.mayAddCategory}
          />
        ) : (
          <div className={CATEGORY_GRID}>
            {shown.map((category) => (
              <CategoryCard
                key={category.id}
                category={category}
                // A category found by one of its sub-categories shows which.
                expanded={expanded.has(category.id) || isFoundBySubCategory(category, query)}
                onToggle={() => toggle(category.id)}
                actions={actions}
                handlers={handlers}
              />
            ))}
          </div>
        )}
      </CategoriesBody>

      <ConfirmDialog
        open={deleting !== null}
        title={deleting ? `Delete ${deleting.row.name}?` : undefined}
        description={
          deleting?.kind === 'category'
            ? deleteCategoryWarning(deleting.row)
            : deleting
              ? deleteSubCategoryWarning(deleting.row)
              : undefined
        }
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}

interface CategoriesBodyProps {
  list: ReturnType<typeof useCategoriesList>;
  children: React.ReactNode;
}

/** The cards, or what stands for them: a problem with nothing read, or the skeleton. */
function CategoriesBody({ list, children }: CategoriesBodyProps) {
  if (list.problem && !list.hasRowsReadBefore) {
    return <ProblemState problem={list.problem} what="list of categories" onRetry={list.refresh} />;
  }
  if (list.isLoading) return <CategoriesListSkeleton />;
  return <>{children}</>;
}
