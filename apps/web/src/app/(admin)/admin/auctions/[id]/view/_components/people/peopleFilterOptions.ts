import { INVITATION_STATUSES, STEP_STATES } from '@oxneer/api';

import type { CheckListOption } from '@/components/common/admin/SearchableCheckList';

import { INVITATION_LOOK, STEP_STATE_LOOK } from '../../_lib/people-display';

/** The eight invitation statuses to filter by, each with what it means. */
export const INVITATION_OPTIONS: CheckListOption[] = INVITATION_STATUSES.map((status) => ({
  value: status,
  label: INVITATION_LOOK[status].label,
  sublabel: INVITATION_LOOK[status].meaning,
}));

/** The five step states to filter by. */
export const STEP_STATE_OPTIONS: CheckListOption[] = STEP_STATES.map((state) => ({
  value: state,
  label: STEP_STATE_LOOK[state].label,
  sublabel: STEP_STATE_LOOK[state].meaning,
}));
