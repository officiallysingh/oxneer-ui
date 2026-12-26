'use client';

import type { InvitationStatusName, Step, StepStateName } from '@oxneer/api';

import { FacetFilter } from '@/components/common/admin/FacetFilter';
import { PhrasesInput } from '@/components/common/admin/PhrasesInput';

import { MAX_PHRASE_LENGTH, MAX_PHRASES, type PeopleFilters } from '../../_lib/people-filters';
import type { PeopleSort } from '../../_lib/people-list';
import { INVITATION_OPTIONS, STEP_STATE_OPTIONS } from './peopleFilterOptions';
import { PeopleFiltersSheet } from './PeopleFiltersSheet';
import { PeopleSortMenu } from './PeopleSortMenu';
import { StepSelect } from './StepSelect';

interface PeopleFilterBarProps {
  filters: PeopleFilters;
  onChange: (patch: Partial<PeopleFilters>) => void;
  sort: PeopleSort;
  onSortChange: (sort: PeopleSort) => void;
  /** The auction's steps, for "one step"; undefined for who may not read them. */
  steps: readonly Step[] | undefined;
}

/**
 * Search terms, the invitation status, the step state (of one step, once a state is chosen) and
 * the order; on phones the facets collapse into one Filters sheet. All apply at once, on the
 * server; "/" focuses the search.
 */
export function PeopleFilterBar({
  filters,
  onChange,
  sort,
  onSortChange,
  steps,
}: PeopleFilterBarProps) {
  return (
    <div className="flex flex-wrap items-start gap-2">
      <div className="min-w-0 flex-[1_1_200px] md:flex-[1_1_320px]">
        <PhrasesInput
          value={filters.phrases}
          onChange={(phrases) => onChange({ phrases })}
          placeholder="Search name, username, email or mobile — Enter to add"
          ariaLabel="Search name, username, email or mobile"
          maxPhrases={MAX_PHRASES}
          maxLength={MAX_PHRASE_LENGTH}
          shortcutKey="/"
          showSearchIcon
        />
      </div>
      <div className="flex gap-2 md:hidden">
        <PeopleSortMenu sort={sort} onChange={onSortChange} variant="phone" />
        <PeopleFiltersSheet filters={filters} onChange={onChange} steps={steps} />
      </div>
      <div className="hidden flex-wrap gap-2 md:flex">
        <FacetFilter
          label="Invitation"
          options={INVITATION_OPTIONS}
          value={filters.invitationStatuses}
          onChange={(chosen) => onChange({ invitationStatuses: chosen as InvitationStatusName[] })}
          searchPlaceholder="Search invitation statuses..."
        />
        <FacetFilter
          label="Step state"
          options={STEP_STATE_OPTIONS}
          value={filters.stepStates}
          onChange={(chosen) => onChange({ stepStates: chosen as StepStateName[] })}
          searchPlaceholder="Search step states..."
        />
        {steps && filters.stepStates.length > 0 && (
          <StepSelect
            steps={steps}
            value={filters.stepId}
            onChange={(stepId) => onChange({ stepId })}
            className="w-56"
          />
        )}
        <PeopleSortMenu sort={sort} onChange={onSortChange} />
      </div>
    </div>
  );
}
