'use client';

import { FacetFilter } from '@/components/common/admin/FacetFilter';
import { PhrasesInput } from '@/components/common/admin/PhrasesInput';
import type { CheckListOption } from '@/components/common/admin/SearchableCheckList';
import type { ListingNames } from '../../_hooks/useListingNames';
import { MAX_PHRASE_LENGTH, MAX_PHRASES, type AuctionsFilters } from '../../_lib/auctions-filters';
import type { AuctionsSort } from '../../_lib/auctions-list';
import { AuctionsMobileFiltersSheet } from './AuctionsMobileFiltersSheet';
import { AuctionsMoreFiltersPopover } from './AuctionsMoreFilters';
import { AuctionsSortMenu } from './AuctionsSortMenu';
import { ListingsFilter } from './ListingsFilter';

interface AuctionsFilterBarProps {
  filters: AuctionsFilters;
  onChange: (patch: Partial<AuctionsFilters>) => void;
  /** Sets categories and drops sub-categories outside them. */
  onCategoriesChange: (ids: string[]) => void;
  categoryOptions: CheckListOption[];
  subCategoryOptions: CheckListOption[];
  /** The names of the chosen listings. */
  listingNames: ListingNames;
  sort: AuctionsSort;
  onSortChange: (sort: AuctionsSort) => void;
}

/**
 * Search terms + Category / Sub-category / Listings facets + "More filters"; on phones the
 * facets collapse into one Filters sheet, beside the order, which the table's header sets on a
 * wider screen. All apply instantly; "/" focuses the search.
 */
export function AuctionsFilterBar({
  filters,
  onChange,
  onCategoriesChange,
  categoryOptions,
  subCategoryOptions,
  listingNames,
  sort,
  onSortChange,
}: AuctionsFilterBarProps) {
  return (
    <div className="flex flex-wrap items-start gap-2">
      <div className="min-w-0 flex-[1_1_200px] md:flex-[1_1_360px]">
        <PhrasesInput
          value={filters.phrases}
          onChange={(phrases) => onChange({ phrases })}
          placeholder="Search title, reference, tag or item — Enter to add"
          ariaLabel="Search title, reference, tag or item"
          maxPhrases={MAX_PHRASES}
          maxLength={MAX_PHRASE_LENGTH}
          shortcutKey="/"
          showSearchIcon
        />
      </div>
      <div className="flex gap-2 md:hidden">
        <AuctionsSortMenu sort={sort} onChange={onSortChange} />
        <AuctionsMobileFiltersSheet
          filters={filters}
          onChange={onChange}
          onCategoriesChange={onCategoriesChange}
          categoryOptions={categoryOptions}
          subCategoryOptions={subCategoryOptions}
          listingNames={listingNames}
        />
      </div>
      <div className="hidden flex-wrap gap-2 md:flex">
        <FacetFilter
          label="Categories"
          options={categoryOptions}
          value={filters.categories}
          onChange={onCategoriesChange}
          emptyMessage="No categories found"
        />
        <FacetFilter
          label="Sub-categories"
          options={subCategoryOptions}
          value={filters.subCategories}
          onChange={(subCategories) => onChange({ subCategories })}
          emptyMessage="No sub-categories found"
        />
        <ListingsFilter
          value={filters.listings}
          onChange={(listings) => onChange({ listings })}
          names={listingNames}
        />
        <AuctionsMoreFiltersPopover filters={filters} onChange={onChange} />
      </div>
    </div>
  );
}
