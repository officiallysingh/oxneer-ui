'use client';

import { useState } from 'react';

import { MultiSelect } from '@/components/common/admin/MultiSelect';
import { Pill } from '@/components/common/admin/Pill';

import { useAuctionSetupIfCreated } from '../../../_context';
import { useSubCategoryChoices } from '../../../_hooks/useSubCategoryChoices';
import {
  MAX_SUB_CATEGORIES,
  categoryIdsOf,
  categoryOptionsOf,
  noLongerOffered,
  pickedOf,
  subCategoryOptionsOf,
  withinCategories,
  type PickedSubCategory,
} from '../../../_lib/wizard/subCategories';
import { ListNotRead } from '../ui/ListNotRead';
import { WizardRow, subLabelClass } from '../ui/wizard-ui';

const DESCRIPTION =
  'Where people find this auction. Choose the categories first, then the sub-categories among theirs.';

/** Once published the setup is read-only: what the auction is listed under is only shown. */
function ListedUnder({ picked }: { picked: PickedSubCategory[] }) {
  return (
    <ul aria-label="Sub-categories of this auction" className="flex flex-wrap gap-1.5">
      {picked.map((subCategory) => (
        <li key={subCategory.id}>
          <Pill tone="muted">
            {subCategory.name} · {subCategory.categoryName}
          </Pill>
        </li>
      ))}
    </ul>
  );
}

/**
 * The Basics screen's row for what the auction is listed under: 1 to 15 sub-categories, chosen
 * in two steps. A category that is taken out takes its sub-categories with it.
 */
export function SubCategoriesRow({
  picked,
  onChange,
  error,
}: {
  picked: PickedSubCategory[];
  onChange: (picked: PickedSubCategory[]) => void;
  error?: string;
}) {
  const setup = useAuctionSetupIfCreated();
  const { categories, failed, readAgain } = useSubCategoryChoices();
  // A category can be chosen before any of its sub-categories is: that much is the row's own.
  const [chosenCategories, setChosenCategories] = useState<string[]>([]);
  const [refusedOneMore, setRefusedOneMore] = useState(false);

  if (setup?.frozen) {
    return (
      <WizardRow label="Listed under" description="Where people find this auction.">
        <ListedUnder picked={picked} />
      </WizardRow>
    );
  }

  // The categories of what is chosen are always chosen, also those a picked listing brought.
  const categoryIds = [...new Set([...categoryIdsOf(picked), ...chosenCategories])];
  const isFull = picked.length >= MAX_SUB_CATEGORIES;
  const gone = noLongerOffered(categories, picked);

  const chooseCategories = (ids: string[]) => {
    setChosenCategories(ids);
    setRefusedOneMore(false);
    const staying = withinCategories(picked, ids);
    if (staying.length !== picked.length) onChange(staying);
  };

  const chooseSubCategories = (ids: string[]) => {
    const oneMoreThanFits = ids.length > MAX_SUB_CATEGORIES;
    setRefusedOneMore(oneMoreThanFits);
    if (!oneMoreThanFits) onChange(pickedOf(ids, categories, picked));
  };

  return (
    <WizardRow label="Listed under" description={DESCRIPTION}>
      <div className="space-y-3">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1.5">
            <p id="categories-label" className={subLabelClass}>
              Categories
            </p>
            <MultiSelect
              id="categories"
              ariaLabelledBy="categories-label"
              options={categoryOptionsOf(categories, picked)}
              value={categoryIds}
              onChange={chooseCategories}
              placeholder="Choose categories"
              searchPlaceholder="Search categories"
              emptyMessage="No category has this name."
            />
          </div>
          <div className="space-y-1.5">
            <p id="subCategories-label" className={subLabelClass}>
              Sub-categories
            </p>
            <MultiSelect
              id="subCategories"
              ariaLabelledBy="subCategories-label"
              options={subCategoryOptionsOf(categories, categoryIds, picked)}
              value={picked.map((subCategory) => subCategory.id)}
              onChange={chooseSubCategories}
              placeholder={categoryIds.length ? 'Choose sub-categories' : 'Choose a category first'}
              searchPlaceholder="Search sub-categories"
              emptyMessage={
                categoryIds.length ? 'No sub-category has this name.' : 'Choose a category first.'
              }
              error={Boolean(error)}
            />
          </div>
        </div>
        {failed && <ListNotRead what="The categories" onReadAgain={readAgain} />}
        {gone.length > 0 && (
          <p className="text-xs text-warning">
            No longer in the catalogue: {gone.map((subCategory) => subCategory.name).join(', ')}.
            Take {gone.length === 1 ? 'it' : 'them'} out to save.
          </p>
        )}
        <p className="text-[11px] text-muted-foreground tabular-nums">
          {picked.length} of {MAX_SUB_CATEGORIES} chosen.
          {isFull && refusedOneMore && ' Take one out to choose another.'}
        </p>
        {error && (
          <p role="alert" className="text-[11px] text-destructive">
            {error}
          </p>
        )}
      </div>
    </WizardRow>
  );
}
