'use client';

import type { ReactNode } from 'react';
import { Filter } from 'lucide-react';
import type { InvitationStatusName, Step, StepStateName } from '@oxneer/api';
import {
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@oxneer/ui';

import { CountBadge } from '@/components/common/admin/FacetFilter';
import { SearchableCheckList } from '@/components/common/admin/SearchableCheckList';

import type { PeopleFilters } from '../../_lib/people-filters';
import { INVITATION_OPTIONS, STEP_STATE_OPTIONS } from './peopleFilterOptions';
import { StepSelect } from './StepSelect';

interface PeopleFiltersSheetProps {
  filters: PeopleFilters;
  onChange: (patch: Partial<PeopleFilters>) => void;
  steps: readonly Step[] | undefined;
}

/** Phone layout: one Filters button (with a count) opening every filter in a bottom sheet. */
export function PeopleFiltersSheet({ filters, onChange, steps }: PeopleFiltersSheetProps) {
  const active = filters.invitationStatuses.length + filters.stepStates.length;

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="relative h-11 w-11"
          aria-label={active ? `Filters, ${active} active` : 'Filters'}
        >
          <Filter />
          {active > 0 && (
            <span className="absolute -right-2 -top-2">
              <CountBadge count={active} />
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-xl p-0">
        <SheetHeader className="px-4 pb-2 pt-4 text-left">
          <SheetTitle className="font-display">Filters</SheetTitle>
          <SheetDescription>Changes apply instantly.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-5 px-4 pb-6">
          <FilterGroup title="Invitation">
            <SearchableCheckList
              options={INVITATION_OPTIONS}
              value={filters.invitationStatuses}
              onChange={(chosen) =>
                onChange({ invitationStatuses: chosen as InvitationStatusName[] })
              }
              searchPlaceholder="Search invitation statuses..."
              autoFocus={false}
            />
          </FilterGroup>
          <FilterGroup title="Step state">
            <SearchableCheckList
              options={STEP_STATE_OPTIONS}
              value={filters.stepStates}
              onChange={(chosen) => onChange({ stepStates: chosen as StepStateName[] })}
              searchPlaceholder="Search step states..."
              autoFocus={false}
            />
          </FilterGroup>
          {steps && filters.stepStates.length > 0 && (
            <StepSelect
              steps={steps}
              value={filters.stepId}
              onChange={(stepId) => onChange({ stepId })}
              className="h-11 w-full"
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-[13px] font-medium">{title}</h3>
      <div className="overflow-hidden rounded-md border border-border">{children}</div>
    </section>
  );
}
