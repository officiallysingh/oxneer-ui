'use client';

import { ArrowUpDown } from 'lucide-react';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@oxneer/ui';

import {
  isAuctionsSort,
  SORT_OPTIONS,
  sortLabel,
  type AuctionsSort,
} from '../../_lib/auctions-list';

interface AuctionsSortMenuProps {
  sort: AuctionsSort;
  onChange: (sort: AuctionsSort) => void;
}

/**
 * The order of the list on a phone, which shows no column headers to sort by: the latest start
 * first, or by title.
 */
export function AuctionsSortMenu({ sort, onChange }: AuctionsSortMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="h-11 w-11"
          aria-label={`Sorted: ${sortLabel(sort).toLowerCase()}`}
        >
          <ArrowUpDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel>Sort by</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={sort}
          onValueChange={(value) => isAuctionsSort(value) && onChange(value)}
        >
          {SORT_OPTIONS.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
