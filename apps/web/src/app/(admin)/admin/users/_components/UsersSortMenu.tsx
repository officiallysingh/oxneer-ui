'use client';

import { ArrowUpDown } from 'lucide-react';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@oxneer/ui';

import { SORT_OPTIONS, type UsersSort } from '../_lib/users-list';

interface UsersSortMenuProps {
  sort: UsersSort;
  onChange: (sort: UsersSort) => void;
  /** `phone`: a 44px button with the icon only. */
  variant?: 'bar' | 'phone';
}

/**
 * The order of the list, by each property the backend sorts users by. The table's headers sort
 * too, but only two of the four have a column, and a phone shows no headers at all.
 */
export function UsersSortMenu({ sort, onChange, variant = 'bar' }: UsersSortMenuProps) {
  const chosen = SORT_OPTIONS.find((option) => option.property === sort.property);
  const label = `Sorted by ${chosen?.label.toLowerCase()}`;

  const chooseProperty = (value: string) => {
    const option = SORT_OPTIONS.find((candidate) => candidate.property === value);
    if (option) onChange({ ...sort, property: option.property });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {variant === 'phone' ? (
          <Button variant="outline" size="icon" className="h-11 w-11" aria-label={label}>
            <ArrowUpDown />
          </Button>
        ) : (
          <Button variant="secondary" aria-label={label}>
            <ArrowUpDown />
            {chosen?.label}
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel>Sort by</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={sort.property} onValueChange={chooseProperty}>
          {SORT_OPTIONS.map((option) => (
            <DropdownMenuRadioItem key={option.property} value={option.property}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={sort.descending ? 'descending' : 'ascending'}
          onValueChange={(direction) =>
            onChange({ ...sort, descending: direction === 'descending' })
          }
        >
          <DropdownMenuRadioItem value="ascending">A to Z</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="descending">Z to A</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
