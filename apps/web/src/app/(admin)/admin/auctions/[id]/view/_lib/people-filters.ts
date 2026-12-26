/** The filters of the participants list: in the address, and as the backend takes them. */
import {
  INVITATION_STATUSES,
  STEP_STATES,
  type InvitationStatusName,
  type ParticipantQuery,
  type StepStateName,
} from '@oxneer/api';

/** The search limits of `GET /auctions/{id}/participants`: more phrases or a longer one is a 400. */
export const MAX_PHRASES = 5;
export const MAX_PHRASE_LENGTH = 100;

export interface PeopleFilters {
  /** Parts of a username, an email, a mobile number or a name. */
  phrases: string[];
  invitationStatuses: InvitationStatusName[];
  stepStates: StepStateName[];
  /** The one step the step states are asked of; any step without it. */
  stepId: string | null;
}

export const EMPTY_FILTERS: PeopleFilters = {
  phrases: [],
  invitationStatuses: [],
  stepStates: [],
  stepId: null,
};

export function hasAnyFilter(filters: PeopleFilters): boolean {
  return (
    filters.phrases.length > 0 ||
    filters.invitationStatuses.length > 0 ||
    filters.stepStates.length > 0
  );
}

/**
 * The filters after a change. A step is only asked of with a step state: once the last state is
 * taken off the step goes too, so it cannot come back unasked with the next state chosen.
 */
export function changeFilters(before: PeopleFilters, patch: Partial<PeopleFilters>): PeopleFilters {
  const after = { ...before, ...patch };
  return after.stepStates.length > 0 ? after : { ...after, stepId: null };
}

// ── The queue ────────────────────────────────────────────────────────────────

/** The two tabs above the list: everyone, and everyone with a submission that waits. */
export type QueueId = 'all' | 'review';

export const QUEUES: readonly { id: QueueId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'review', label: 'Waiting for review' },
];

/** A submitted step waits for the auctioneer: a form to approve, a reported payment. */
const WAITS_FOR_REVIEW: readonly StepStateName[] = ['SUBMITTED'];

/** The queue as filters: what its count asks the backend for. */
export function filtersOfQueue(queue: QueueId): PeopleFilters {
  return queue === 'review'
    ? { ...EMPTY_FILTERS, stepStates: [...WAITS_FOR_REVIEW] }
    : EMPTY_FILTERS;
}

/**
 * The tab the step states stand for, or null when they are another choice. The queue narrowed to
 * one step is still the queue.
 */
export function activeQueue(filters: PeopleFilters): QueueId | null {
  if (filters.stepStates.length === 0) return 'all';
  return filters.stepStates.join() === WAITS_FOR_REVIEW.join() ? 'review' : null;
}

/** Turns to a tab: the search and the invitation statuses stay, the step states are the tab's. */
export function applyQueue(filters: PeopleFilters, queue: QueueId): PeopleFilters {
  return { ...filters, stepStates: filtersOfQueue(queue).stepStates, stepId: null };
}

// ── The address ──────────────────────────────────────────────────────────────

/** The backend's own parameter names, so a link stays readable. */
const PARAMS = ['phrases', 'invitationStatus', 'stepState', 'stepId'] as const;
const STEP_ID = /^[0-9a-fA-F]{24}$/;

function known<Name extends string>(names: readonly Name[], values: string[]): Name[] {
  return names.filter((name) => values.includes(name));
}

/** A phrase the backend takes: not empty, and no longer than its limit. */
function isPhraseTaken(phrase: string): boolean {
  return phrase.trim().length > 0 && phrase.length <= MAX_PHRASE_LENGTH;
}

/** The filters an address names. What the backend would refuse is dropped. */
export function parseFilters(params: URLSearchParams): PeopleFilters {
  const stepStates = known(STEP_STATES, params.getAll('stepState'));
  const stepId = params.get('stepId');
  return {
    phrases: params.getAll('phrases').filter(isPhraseTaken).slice(0, MAX_PHRASES),
    invitationStatuses: known(INVITATION_STATUSES, params.getAll('invitationStatus')),
    stepStates,
    stepId: stepId && STEP_ID.test(stepId) && stepStates.length > 0 ? stepId : null,
  };
}

/**
 * The address with these filters in it. Everything else in the address stays: the open tab, the
 * participant and step an email names.
 */
export function filtersIntoSearchParams(
  filters: PeopleFilters,
  address: URLSearchParams,
): URLSearchParams {
  const params = new URLSearchParams(address);
  PARAMS.forEach((name) => params.delete(name));
  filters.phrases.forEach((phrase) => params.append('phrases', phrase));
  filters.invitationStatuses.forEach((status) => params.append('invitationStatus', status));
  filters.stepStates.forEach((state) => params.append('stepState', state));
  if (filters.stepId && filters.stepStates.length > 0) params.set('stepId', filters.stepId);
  return params;
}

/** The chosen values in the backend's order, however they were picked: what an address is read as. */
function inKnownOrder(filters: PeopleFilters): PeopleFilters {
  return {
    ...filters,
    invitationStatuses: known(INVITATION_STATUSES, filters.invitationStatuses),
    stepStates: known(STEP_STATES, filters.stepStates),
  };
}

/** Whether the address names exactly these filters, in whatever order either holds them. */
export function addressNames(address: URLSearchParams, filters: PeopleFilters): boolean {
  const onlyFilters = (of: PeopleFilters) =>
    filtersIntoSearchParams(inKnownOrder(of), new URLSearchParams()).toString();
  return onlyFilters(parseFilters(address)) === onlyFilters(filters);
}

// ── The call ─────────────────────────────────────────────────────────────────

function unlessEmpty<Value>(values: Value[]): Value[] | undefined {
  return values.length > 0 ? values : undefined;
}

/** The filters as the list call takes them. What is not set is left out of the call. */
export function toParticipantQuery(filters: PeopleFilters): ParticipantQuery {
  const stepState = unlessEmpty(filters.stepStates);
  const query: ParticipantQuery = {
    phrases: unlessEmpty(filters.phrases),
    invitationStatus: unlessEmpty(filters.invitationStatuses),
    stepState,
    // The backend ignores a step without a state.
    stepId: stepState && filters.stepId ? filters.stepId : undefined,
  };
  return Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined));
}
