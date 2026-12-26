'use client';

import Link from 'next/link';
import { ChevronDown, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@oxneer/ui';

import Tip from '@/components/common/admin/Tip';
import { CategoryIcon } from '@/components/common/CategoryIcon';

import type { CategoryActionStates } from '../_hooks/useCategoryActionStates';
import { categoryHref, isOffered } from '../_lib/category-actions';
import type { CategoryRow, SubCategoryRow } from '../_lib/category-tree';

/** What a card can do. Built once by the page. */
export interface CategoryCardHandlers {
  onDelete: (category: CategoryRow) => void;
  onDeleteSubCategory: (subCategory: SubCategoryRow) => void;
}

interface CategoryCardProps {
  category: CategoryRow;
  expanded: boolean;
  onToggle: () => void;
  /** What the signed-in user may do; a reader gets the card with no button but the toggle. */
  actions: CategoryActionStates;
  handlers: CategoryCardHandlers;
}

const ICON_BUTTON = 'h-11 w-11 text-muted-foreground hover:text-foreground md:h-9 md:w-9';
const DELETE_BUTTON =
  'h-11 w-11 text-muted-foreground hover:bg-destructive/10 hover:text-destructive md:h-9 md:w-9';

const plural = (count: number) => `${count} ${count === 1 ? 'sub-category' : 'sub-categories'}`;

/** A category with its sub-categories, which open under it. */
export function CategoryCard({
  category,
  expanded,
  onToggle,
  actions,
  handlers,
}: CategoryCardProps) {
  const ToggleIcon = expanded ? ChevronDown : ChevronRight;
  const panelId = `sub-categories-of-${category.id}`;

  return (
    <article
      aria-label={category.name}
      className="flex flex-col overflow-hidden rounded-xl border border-border bg-card"
    >
      <div className="flex items-start gap-3 p-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-2xl">
          <CategoryIcon value={category.icon} size={22} />
        </div>
        <h3 className="min-w-0 flex-1 self-center break-words font-semibold text-foreground">
          {category.name}
        </h3>
        <div className="flex shrink-0 items-center">
          {isOffered(actions.ofCategory, 'edit') && (
            <Tip label="Edit category">
              <Button asChild variant="ghost" size="icon" className={ICON_BUTTON}>
                <Link href={categoryHref.edit(category)} aria-label={`Edit ${category.name}`}>
                  <Pencil />
                </Link>
              </Button>
            </Tip>
          )}
          {isOffered(actions.ofCategory, 'delete') && (
            <Tip label="Delete category">
              <Button
                variant="ghost"
                size="icon"
                className={DELETE_BUTTON}
                onClick={() => handlers.onDelete(category)}
                aria-label={`Delete ${category.name}`}
              >
                <Trash2 />
              </Button>
            </Tip>
          )}
        </div>
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-border bg-muted/20 px-2 py-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={panelId}
          className="h-11 gap-1.5 px-2 text-[13px] font-normal text-muted-foreground hover:bg-muted hover:text-foreground md:h-9"
        >
          <ToggleIcon aria-hidden />
          {plural(category.subCategories.length)}
        </Button>
        {isOffered(actions.ofCategory, 'addSubCategory') && (
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-11 gap-1 px-2 text-primary hover:bg-primary/10 hover:text-primary md:h-9"
          >
            <Link
              href={categoryHref.newSubCategory(category)}
              aria-label={`Add a sub-category to ${category.name}`}
            >
              <Plus aria-hidden />
              Add sub-category
            </Link>
          </Button>
        )}
      </div>

      {expanded && (
        <div id={panelId} className="border-t border-border">
          {category.subCategories.length === 0 ? (
            <p className="px-4 py-3 text-[13px] text-muted-foreground">No sub-categories yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {category.subCategories.map((subCategory) => (
                <SubCategoryLine
                  key={subCategory.id}
                  subCategory={subCategory}
                  actions={actions}
                  onDelete={() => handlers.onDeleteSubCategory(subCategory)}
                />
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  );
}

interface SubCategoryLineProps {
  subCategory: SubCategoryRow;
  actions: CategoryActionStates;
  onDelete: () => void;
}

function SubCategoryLine({ subCategory, actions, onDelete }: SubCategoryLineProps) {
  return (
    <li className="flex min-h-11 items-center gap-2.5 py-0.5 pl-4 pr-2">
      <span className="flex w-5 shrink-0 justify-center text-muted-foreground">
        <CategoryIcon value={subCategory.icon} size={16} />
      </span>
      <span className="min-w-0 flex-1 break-words py-2 text-sm text-foreground">
        {subCategory.name}
      </span>
      {isOffered(actions.ofSubCategory, 'edit') && (
        <Tip label="Edit sub-category">
          <Button asChild variant="ghost" size="icon" className={ICON_BUTTON}>
            <Link
              href={categoryHref.editSubCategory(subCategory)}
              aria-label={`Edit ${subCategory.name}`}
            >
              <Pencil />
            </Link>
          </Button>
        </Tip>
      )}
      {isOffered(actions.ofSubCategory, 'delete') && (
        <Tip label="Delete sub-category">
          <Button
            variant="ghost"
            size="icon"
            className={DELETE_BUTTON}
            onClick={onDelete}
            aria-label={`Delete ${subCategory.name}`}
          >
            <Trash2 />
          </Button>
        </Tip>
      )}
    </li>
  );
}
