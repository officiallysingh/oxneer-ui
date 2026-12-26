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

import { QuickSearchInput } from '@/components/common/admin/QuickSearchInput';

import { SORT_LABELS, type RolesSort } from '../_lib/roles-list';

interface RolesToolbarProps {
  query: string;
  onQueryChange: (query: string) => void;
  sort: RolesSort;
  onSortChange: (sort: RolesSort) => void;
}

const SORTS = Object.keys(SORT_LABELS) as RolesSort[];

/** The search and the order of the roles list. */
export function RolesToolbar({ query, onQueryChange, sort, onSortChange }: RolesToolbarProps) {
  return (
    <div className="flex items-center gap-2">
      <QuickSearchInput
        value={query}
        onChange={onQueryChange}
        placeholder="Search by label, name or description"
        ariaLabel="Search roles"
        shortcutKey="/"
        className="max-w-[520px] flex-1"
      />
      <div className="hidden flex-1 md:block" />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" aria-label={`Sorted by ${SORT_LABELS[sort].toLowerCase()}`}>
            <ArrowUpDown />
            <span className="hidden sm:inline">{SORT_LABELS[sort]}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuLabel>Sort by</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={sort}
            onValueChange={(chosen) => onSortChange(chosen as RolesSort)}
          >
            {SORTS.map((option) => (
              <DropdownMenuRadioItem key={option} value={option}>
                {SORT_LABELS[option]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
