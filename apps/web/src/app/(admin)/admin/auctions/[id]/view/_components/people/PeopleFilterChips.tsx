'use client';

import type { Step } from '@oxneer/api';

import { RemovableChip } from '@/components/common/admin/RemovableChip';
import { TextAction } from '@/components/common/admin/TextAction';

import { INVITATION_LOOK, STEP_STATE_LOOK, stepNameOf } from '../../_lib/people-display';
import type { PeopleFilters } from '../../_lib/people-filters';

interface PeopleFilterChipsProps {
  filters: PeopleFilters;
  onChange: (patch: Partial<PeopleFilters>) => void;
  onClearAll: () => void;
  steps: readonly Step[] | undefined;
}

interface Chip {
  key: string;
  label: string;
  remove: () => void;
}

/** "Filtered by:" row for the invitation, step state and step filters (search terms show in the input). */
export function PeopleFilterChips({
  filters,
  onChange,
  onClearAll,
  steps,
}: PeopleFilterChipsProps) {
  const chips: Chip[] = [
    ...filters.invitationStatuses.map((status) => ({
      key: `invitation:${status}`,
      label: `Invitation: ${INVITATION_LOOK[status].label}`,
      remove: () =>
        onChange({
          invitationStatuses: filters.invitationStatuses.filter((other) => other !== status),
        }),
    })),
    ...filters.stepStates.map((state) => ({
      key: `state:${state}`,
      label: `Step state: ${STEP_STATE_LOOK[state].label}`,
      remove: () => onChange({ stepStates: filters.stepStates.filter((other) => other !== state) }),
    })),
  ];
  if (filters.stepId && filters.stepStates.length > 0) {
    chips.push({
      key: 'step',
      label: `Step: ${stepNameOf(steps, filters.stepId)}`,
      remove: () => onChange({ stepId: null }),
    });
  }

  if (chips.length === 0 && filters.phrases.length === 0) return null;

  return (
    <div className="-mt-1.5 flex flex-wrap items-center gap-1.5">
      {chips.length > 0 && (
        <span className="mr-0.5 text-xs text-muted-foreground">Filtered by:</span>
      )}
      {chips.map((chip) => (
        <RemovableChip
          key={chip.key}
          label={chip.label}
          onRemove={chip.remove}
          removeLabel={`Remove filter ${chip.label}`}
          variant="primary"
        />
      ))}
      <TextAction tone="muted" onClick={onClearAll}>
        Clear all
      </TextAction>
    </div>
  );
}
