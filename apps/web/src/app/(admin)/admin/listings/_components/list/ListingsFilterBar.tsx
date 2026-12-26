'use client';

import { FacetFilter } from '@/components/common/admin/FacetFilter';
import { PhrasesInput } from '@/components/common/admin/PhrasesInput';

import { useCategoryOptions } from '../../_hooks/useCategoryOptions';
import { MAX_PHRASE_LENGTH, MAX_PHRASES, type ListingsFilters } from '../../_lib/listings-filters';

interface ListingsFilterBarProps {
  filters: ListingsFilters;
  onChange: (patch: Partial<ListingsFilters>) => void;
}

/** The search phrases and the two facets. Each applies at once; "/" focuses the search. */
export function ListingsFilterBar({ filters, onChange }: ListingsFilterBarProps) {
  const { categoryOptions, subCategoryOptions } = useCategoryOptions();

  return (
    <div className="flex flex-wrap items-start gap-2">
      <div className="min-w-0 flex-[1_1_100%] md:flex-[1_1_360px]">
        <PhrasesInput
          value={filters.phrases}
          onChange={(phrases) => onChange({ phrases })}
          placeholder="Search name, description or tag — Enter to add"
          ariaLabel="Search name, description or tag"
          maxPhrases={MAX_PHRASES}
          maxLength={MAX_PHRASE_LENGTH}
          shortcutKey="/"
          showSearchIcon
        />
      </div>
      <FacetFilter
        label="Category"
        options={categoryOptions}
        value={filters.categories}
        onChange={(categories) => onChange({ categories })}
        emptyMessage="No categories found"
      />
      <FacetFilter
        label="Sub-category"
        options={subCategoryOptions}
        value={filters.subCategories}
        onChange={(subCategories) => onChange({ subCategories })}
        emptyMessage="No sub-categories found"
      />
    </div>
  );
}
