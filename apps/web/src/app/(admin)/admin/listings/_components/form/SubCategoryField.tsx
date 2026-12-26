'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { Combobox, Label } from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';
import { useController, type Control } from 'react-hook-form';

import { categoryQueries } from '@/app/(admin)/admin/master/categories/_hooks/categoryQueries';
import { ChangedDot } from '@/components/common/admin/ChangedDot';
import { TextAction } from '@/components/common/admin/TextAction';

import { LISTING_FIELD_IDS, type ListingDetailsValues } from '../../_lib/listing-form';
import {
  categoryIdOf,
  categoryOptionsOf,
  choicesOf,
  isWithin,
  subCategoryOptionsOf,
  withSaved,
  type SubCategoryChoice,
} from '../../_lib/sub-category-choices';

const CATEGORY_ID = 'listing-category';
const CATEGORIES_PAGE = '/admin/master/categories';

interface SubCategoryFieldProps {
  control: Control<ListingDetailsValues>;
  /** The sub-category the listing is saved with, offered also when the master data lost it. */
  saved: SubCategoryChoice | null;
  disabled?: boolean;
  /** Whether a choice that differs from the saved one is marked. Off in a form that creates. */
  marksChange: boolean;
}

/**
 * What the listing is filed under, chosen in two steps: the category narrows the
 * sub-categories and is not saved on its own, since it follows from the sub-category.
 */
export function SubCategoryField({ control, saved, disabled, marksChange }: SubCategoryFieldProps) {
  const { field, fieldState } = useController({ control, name: 'subCategory' });
  const read = useQuery(categoryQueries.subCategories());
  const choices = useMemo(() => withSaved(choicesOf(read.data ?? []), saved), [read.data, saved]);
  // Null: the category list shows the category of the chosen sub-category.
  const [narrowedTo, setNarrowedTo] = useState<string | null>(null);

  // A form that is reset may hold a sub-category of another category than the list was narrowed to.
  const narrowingHolds =
    narrowedTo !== null && (field.value === '' || isWithin(choices, field.value, narrowedTo));
  const categoryId = narrowingHolds ? narrowedTo : categoryIdOf(choices, field.value);

  const chooseCategory = (id: string) => {
    setNarrowedTo(id);
    if (field.value !== '' && !isWithin(choices, field.value, id)) field.onChange('');
  };
  const chooseSubCategory = (id: string) => {
    field.onChange(id);
    setNarrowedTo(null);
  };

  const problem = fieldState.error?.message;
  const isReading = read.isPending;
  const hasNone = !isReading && !read.isError && choices.length === 0;

  return (
    <div className="space-y-1.5">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={CATEGORY_ID}>Category</Label>
          <Combobox
            id={CATEGORY_ID}
            value={categoryId}
            options={categoryOptionsOf(choices)}
            onChange={chooseCategory}
            placeholder={isReading ? 'Reading…' : 'Every category'}
            disabled={disabled || isReading || choices.length === 0}
          />
        </div>
        <div className="space-y-1.5">
          <Label
            htmlFor={LISTING_FIELD_IDS.subCategory}
            className={problem ? 'text-destructive' : undefined}
          >
            Sub-category
            <span className="ml-0.5 text-destructive">*</span>
            {marksChange && fieldState.isDirty && <ChangedDot />}
          </Label>
          <Combobox
            id={LISTING_FIELD_IDS.subCategory}
            value={field.value}
            options={subCategoryOptionsOf(choices, categoryId)}
            onChange={chooseSubCategory}
            placeholder={isReading ? 'Reading…' : 'Choose a sub-category'}
            disabled={disabled || isReading || choices.length === 0}
            className={problem ? 'border-destructive' : undefined}
          />
        </div>
      </div>
      {problem && (
        <p role="alert" className="flex items-start gap-1.5 text-[13px] text-destructive">
          <AlertCircle aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {problem}
        </p>
      )}
      {read.isError && (
        <p role="alert" className="text-[13px] text-destructive">
          The sub-categories could not be read.{' '}
          <TextAction onClick={() => void read.refetch()}>Try again</TextAction>
        </p>
      )}
      {hasNone && (
        <p className="text-[13px] text-muted-foreground">
          There is no sub-category yet. Add one under{' '}
          <Link href={CATEGORIES_PAGE} className="text-foreground underline underline-offset-2">
            Categories
          </Link>
          .
        </p>
      )}
      {!problem && !read.isError && !hasNone && (
        <p className="text-[13px] text-muted-foreground">
          The category narrows the sub-categories. A listing is saved with its sub-category; the
          category follows from it.
        </p>
      )}
    </div>
  );
}
