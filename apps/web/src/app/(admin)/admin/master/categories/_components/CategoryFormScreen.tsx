'use client';

import Link from 'next/link';
import { Tag } from 'lucide-react';
import { Button, Skeleton } from '@oxneer/ui';

import { ListEmptyState } from '@/components/common/admin/ListEmptyState';
import { ProblemState } from '@/components/common/admin/ProblemState';

import { useCategoriesList } from '../_hooks/useCategoriesList';
import { useOpenedTarget } from '../_hooks/useCategoryForm';
import { CATEGORIES } from '../_lib/category-actions';
import { targetOf, type CategoryFormRoute, type CategoryFormTarget } from '../_lib/category-tree';
import { CategoriesBreadcrumb } from './CategoriesBreadcrumb';
import { CategoryForm } from './CategoryForm';

const BACK = { href: CATEGORIES, label: 'Back to categories' };

function headingOf(target: CategoryFormTarget): { title: string; description: string } {
  switch (target.kind) {
    case 'newCategory':
      return {
        title: 'Add category',
        description: 'A category groups the sub-categories listings and auctions are filed under.',
      };
    case 'category':
      return { title: `Edit ${target.saved.name}`, description: 'A category' };
    case 'newSubCategory':
      return { title: 'Add sub-category', description: `Under ${target.parent.name}` };
    case 'subCategory':
      return {
        title: `Edit ${target.saved.name}`,
        description: `A sub-category of ${target.parent.name}`,
      };
  }
}

/** What stands in the breadcrumb while the record of the address is still being read. */
const WAITING_TITLE: Record<CategoryFormRoute['kind'], string> = {
  newCategory: 'Add category',
  category: 'Edit category',
  newSubCategory: 'Add sub-category',
  subCategory: 'Edit sub-category',
};

/**
 * A form page of this feature: it reads the categories (the form needs the names that are
 * taken, and an edit its record), and shows the form, or what stands for it.
 */
export function CategoryFormScreen({ route }: { route: CategoryFormRoute }) {
  // Keyed so that another record opens with a form of its own.
  return <CategoryFormOf key={JSON.stringify(route)} route={route} />;
}

function CategoryFormOf({ route }: { route: CategoryFormRoute }) {
  const list = useCategoriesList();
  const target = useOpenedTarget(list.isLoading ? null : targetOf(route, list.tree));

  if (list.problem && !list.hasRowsReadBefore) {
    return (
      <ProblemState problem={list.problem} what="category" onRetry={list.refresh} back={BACK} />
    );
  }
  if (list.isLoading) return <CategoryFormSkeleton title={WAITING_TITLE[route.kind]} />;

  if (!target) return <NotThere />;

  const heading = headingOf(target);
  return (
    <FormPage title={heading.title} description={heading.description}>
      <CategoryForm target={target} tree={list.tree} />
    </FormPage>
  );
}

interface FormPageProps {
  title: string;
  description?: string;
  children: React.ReactNode;
}

function FormPage({ title, description, children }: FormPageProps) {
  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-5">
      <header className="flex flex-col gap-2.5">
        <CategoriesBreadcrumb current={title} />
        <div>
          <h1 className="font-display text-2xl font-semibold text-foreground">{title}</h1>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
      </header>
      <div className="rounded-xl border border-border bg-card p-4 sm:p-6">{children}</div>
    </div>
  );
}

function CategoryFormSkeleton({ title }: { title: string }) {
  return (
    <FormPage title={title}>
      <div aria-busy="true" aria-label="Loading" className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-16" />
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-36 w-full" />
        </div>
        <Skeleton className="h-10 w-36" />
      </div>
    </FormPage>
  );
}

/** The address names a category or a sub-category that was deleted, or never was. */
function NotThere() {
  return (
    <div className="rounded-xl border border-border bg-card">
      <ListEmptyState
        icon={Tag}
        title="This is not there any more"
        hint="It may have been deleted, or moved to another category."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={BACK.href}>{BACK.label}</Link>
          </Button>
        }
      />
    </div>
  );
}
