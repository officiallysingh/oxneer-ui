'use client';

import { useId } from 'react';
import { ChevronLeft, ChevronRight, Gavel, Search, SearchX, X } from 'lucide-react';
import { Button, cn, DatePicker, Input } from '@oxneer/ui';

import ErrorAlert from '@/components/common/admin/ErrorAlert';
import { FacetFilter } from '@/components/common/admin/FacetFilter';
import { ListEmptyState } from '@/components/common/admin/ListEmptyState';
import { ProblemState } from '@/components/common/admin/ProblemState';
import { SegmentedControl, type SegmentOption } from '@/components/common/admin/SegmentedControl';
import {
  categoryOptions as toCategoryOptions,
  pruneSubCategories,
  subCategoryOptions as toSubCategoryOptions,
} from '@/components/common/category-options';
import { useCategories } from '@/hooks/useCategories';

import { MAX_SEARCH_LENGTH, type AuctionBrowse, type DirectionFilter } from './browse-filters';
import { wordsOfDirection } from './direction-words';
import { PublicAuctionCard, PublicAuctionCardSkeleton } from './PublicAuctionCard';

const DIRECTIONS: readonly SegmentOption<DirectionFilter>[] = [
  { value: 'ANY', label: 'All' },
  { value: 'FORWARD', label: wordsOfDirection('FORWARD').side },
  { value: 'REVERSE', label: wordsOfDirection('REVERSE').side },
];

/** As many places as a first page of cards fills at full width. */
const CARDS_WHILE_LOADING = 6;

/** The browse section of the home page: filters that apply as they are set, then the grid. */
export default function AuctionGrid({ browse }: { browse: AuctionBrowse }) {
  const hasAnswer = !browse.isLoading && (!browse.problem || browse.hasCardsReadBefore);

  return (
    <section id="auctions" className="scroll-mt-20 py-20">
      <div className="container mx-auto px-6">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground text-balance md:text-4xl">
              Browse auctions
            </h2>
            <p className="mt-2 max-w-xl text-muted-foreground">
              Live and upcoming auctions you can take part in.
            </p>
          </div>
          {hasAnswer && (
            <p
              data-slot="auction-grid-count"
              className="text-sm tabular-nums text-muted-foreground"
              aria-live="polite"
            >
              {browse.totalRecords === 1 ? '1 auction' : `${browse.totalRecords} auctions`}
            </p>
          )}
        </div>

        <GridFilters browse={browse} />

        <div className="mt-8 space-y-4">
          {Boolean(browse.problem) && browse.hasCardsReadBefore && (
            <ErrorAlert message="The auctions could not be read again. This is what was read last." />
          )}
          <GridBody browse={browse} />
        </div>

        {hasAnswer && browse.totalPages > 1 && <GridPages browse={browse} />}
      </div>
    </section>
  );
}

function GridFilters({ browse }: { browse: AuctionBrowse }) {
  const categories = useCategories();
  const { filters, changeFilters } = browse;

  const setCategories = (ids: string[]) =>
    changeFilters({
      categories: ids,
      subCategories: pruneSubCategories(categories, ids, filters.subCategories),
    });

  return (
    <div className="mt-8 flex flex-wrap items-center gap-2">
      <div className="relative min-w-0 flex-[1_1_260px]">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          value={filters.search}
          onChange={(event) => changeFilters({ search: event.target.value })}
          maxLength={MAX_SEARCH_LENGTH}
          placeholder="Search by title, reference or item"
          aria-label="Search auctions"
          className="h-10 pl-9"
        />
      </div>
      <SegmentedControl
        label="Selling or buying"
        options={DIRECTIONS}
        value={filters.direction}
        onChange={(direction) => changeFilters({ direction })}
      />
      <FacetFilter
        label="Categories"
        options={toCategoryOptions(categories)}
        value={filters.categories}
        onChange={setCategories}
        emptyMessage="No categories found"
      />
      <FacetFilter
        label="Sub-categories"
        options={toSubCategoryOptions(categories, filters.categories)}
        value={filters.subCategories}
        onChange={(subCategories) => changeFilters({ subCategories })}
        emptyMessage="No sub-categories found"
      />
      <DateFilter
        name="Starts from"
        value={filters.fromDate}
        onChange={(fromDate) => changeFilters({ fromDate })}
      />
      <DateFilter
        name="Starts by"
        value={filters.tillDate}
        onChange={(tillDate) => changeFilters({ tillDate })}
      />
      {browse.isFiltered && (
        <Button variant="ghost" onClick={browse.clearFilters}>
          <X />
          Clear
        </Button>
      )}
    </div>
  );
}

interface DateFilterProps {
  name: string;
  value: string;
  onChange: (date: string) => void;
}

/**
 * One date of the filters, with its name beside it. A set date takes the place of the picker's
 * own hint, so the name stands outside: two dates side by side would not say which is which.
 */
function DateFilter({ name, value, onChange }: DateFilterProps) {
  const nameId = useId();

  return (
    <div role="group" aria-labelledby={nameId} className="flex items-center gap-2">
      <span id={nameId} className="text-sm text-muted-foreground">
        {name}
      </span>
      {/* As wide as its date: a long month does not fit a fixed width. */}
      <DatePicker value={value} onChange={onChange} placeholder="Any date" className="w-auto" />
    </div>
  );
}

function GridBody({ browse }: { browse: AuctionBrowse }) {
  if (browse.problem && !browse.hasCardsReadBefore) {
    return (
      <ProblemState problem={browse.problem} what="list of auctions" onRetry={browse.readAgain} />
    );
  }

  if (browse.isLoading) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading auctions"
        className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
      >
        {Array.from({ length: CARDS_WHILE_LOADING }, (_, place) => (
          <PublicAuctionCardSkeleton key={place} />
        ))}
      </div>
    );
  }

  if (browse.auctions.length === 0) {
    return browse.isFiltered ? (
      <ListEmptyState
        icon={SearchX}
        title="No auctions match your search"
        hint="Try fewer words, another category or a wider date range."
        action={
          <Button variant="outline" onClick={browse.clearFilters}>
            Clear filters
          </Button>
        }
      />
    ) : (
      <ListEmptyState
        icon={Gavel}
        title="No auctions are open right now"
        hint="New auctions appear here as soon as they’re published."
      />
    );
  }

  return (
    <ul
      aria-label="Auctions"
      // Another page or filter is on its way: these cards are still the ones before.
      aria-busy={browse.isReadingAnother}
      className={cn(
        'grid gap-5 transition-opacity sm:grid-cols-2 lg:grid-cols-3',
        browse.isReadingAnother && 'opacity-60',
      )}
    >
      {browse.auctions.map((auction) => (
        <li key={auction.id}>
          <PublicAuctionCard auction={auction} />
        </li>
      ))}
    </ul>
  );
}

function GridPages({ browse }: { browse: AuctionBrowse }) {
  const { pageIndex, totalPages, setPageIndex } = browse;

  return (
    <nav aria-label="Auction pages" className="mt-10 flex items-center justify-center gap-3">
      <Button
        variant="outline"
        onClick={() => setPageIndex(pageIndex - 1)}
        disabled={pageIndex === 0}
      >
        <ChevronLeft />
        Previous
      </Button>
      <span className="text-sm tabular-nums text-muted-foreground">
        Page {pageIndex + 1} of {totalPages}
      </span>
      <Button
        variant="outline"
        onClick={() => setPageIndex(pageIndex + 1)}
        disabled={pageIndex + 1 >= totalPages}
      >
        Next
        <ChevronRight />
      </Button>
    </nav>
  );
}
