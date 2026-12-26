/** @jest-environment node */
import {
  EMPTY_FILTERS,
  activeQueue,
  addressNames,
  applyQueue,
  changeFilters,
  filtersIntoSearchParams,
  hasAnyFilter,
  parseFilters,
  toParticipantQuery,
  type PeopleFilters,
} from '../people-filters';
import { DEFAULT_SORT, participantsListQuery, sortOfTable, tableSortOf } from '../people-list';

const STEP = '6b2f63a7847646b18de482b5';

const FILTERED: PeopleFilters = {
  phrases: ['asha', 'rao'],
  invitationStatuses: ['INVITED', 'ACCEPTED'],
  stepStates: ['REJECTED'],
  stepId: STEP,
};

describe('the filters in the address', () => {
  it('are written with the backend’s own names, and read back the same', () => {
    const params = filtersIntoSearchParams(FILTERED, new URLSearchParams());

    expect(params.toString()).toBe(
      `phrases=asha&phrases=rao&invitationStatus=INVITED&invitationStatus=ACCEPTED&stepState=REJECTED&stepId=${STEP}`,
    );
    expect(parseFilters(params)).toEqual(FILTERED);
  });

  it('leave everything else in the address alone: the open tab, the participant an email names', () => {
    const address = new URLSearchParams('tab=people&participant=p1&phrases=old');

    const params = filtersIntoSearchParams({ ...EMPTY_FILTERS, phrases: ['new'] }, address);

    expect(params.toString()).toBe('tab=people&participant=p1&phrases=new');
    expect(filtersIntoSearchParams(EMPTY_FILTERS, address).toString()).toBe(
      'tab=people&participant=p1',
    );
  });

  it('a value the backend does not know is dropped: a link must not end in a refusal', () => {
    const params = new URLSearchParams(
      'invitationStatus=PENDING&invitationStatus=NA&stepState=APPROVED&stepId=not-an-id',
    );

    expect(parseFilters(params)).toEqual({ ...EMPTY_FILTERS, invitationStatuses: ['NA'] });
  });

  it('at most five phrases are read, as the backend takes them', () => {
    const params = new URLSearchParams(
      'phrases=a&phrases=b&phrases=c&phrases=d&phrases=e&phrases=f',
    );

    expect(parseFilters(params).phrases).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('an empty phrase and one longer than the backend takes are dropped', () => {
    const params = new URLSearchParams(`phrases=&phrases=asha&phrases=${'x'.repeat(101)}`);

    expect(parseFilters(params).phrases).toEqual(['asha']);
  });
});

describe('addressNames', () => {
  it('is true for filters picked in another order than the address writes them', () => {
    const address = new URLSearchParams('invitationStatus=INVITED&invitationStatus=ACCEPTED');
    const pickedTheOtherWayRound = {
      ...EMPTY_FILTERS,
      invitationStatuses: ['ACCEPTED', 'INVITED'] as PeopleFilters['invitationStatuses'],
    };

    expect(addressNames(address, pickedTheOtherWayRound)).toBe(true);
  });

  it('is true for the same filters in another order, and with other things beside them', () => {
    const address = new URLSearchParams(
      `stepId=${STEP}&tab=people&stepState=REJECTED&invitationStatus=INVITED&invitationStatus=ACCEPTED&phrases=asha&phrases=rao`,
    );

    expect(addressNames(address, FILTERED)).toBe(true);
    expect(addressNames(new URLSearchParams('tab=people'), EMPTY_FILTERS)).toBe(true);
  });

  it('is false once a filter differs', () => {
    expect(addressNames(new URLSearchParams('phrases=asha'), FILTERED)).toBe(false);
    expect(addressNames(new URLSearchParams('phrases=asha'), EMPTY_FILTERS)).toBe(false);
  });
});

describe('changeFilters', () => {
  it('changes what the patch names and keeps the rest', () => {
    expect(changeFilters(FILTERED, { phrases: [] })).toEqual({ ...FILTERED, phrases: [] });
  });

  it('takes the step off with the last step state', () => {
    expect(changeFilters(FILTERED, { stepStates: [] })).toEqual({
      ...FILTERED,
      stepStates: [],
      stepId: null,
    });
  });
});

describe('the queue of what waits for review', () => {
  it('is the list of everyone with a submitted step', () => {
    expect(applyQueue(EMPTY_FILTERS, 'review').stepStates).toEqual(['SUBMITTED']);
    expect(activeQueue(applyQueue(EMPTY_FILTERS, 'review'))).toBe('review');
  });

  it('“All” takes the step states off and keeps what else is filtered', () => {
    const all = applyQueue(FILTERED, 'all');

    expect(all).toEqual({ ...FILTERED, stepStates: [], stepId: null });
    expect(activeQueue(all)).toBe('all');
  });

  it('narrowed to one step it is still the queue', () => {
    const ofOneStep = { ...applyQueue(EMPTY_FILTERS, 'review'), stepId: STEP };

    expect(activeQueue(ofOneStep)).toBe('review');
  });

  it('no tab stands for another choice of step states', () => {
    expect(activeQueue(FILTERED)).toBeNull();
    expect(activeQueue({ ...EMPTY_FILTERS, stepStates: ['SUBMITTED', 'REJECTED'] })).toBeNull();
  });
});

describe('hasAnyFilter', () => {
  it('is false for the whole list, true for any narrowing', () => {
    expect(hasAnyFilter(EMPTY_FILTERS)).toBe(false);
    expect(hasAnyFilter({ ...EMPTY_FILTERS, phrases: ['a'] })).toBe(true);
    expect(hasAnyFilter({ ...EMPTY_FILTERS, invitationStatuses: ['NA'] })).toBe(true);
    expect(hasAnyFilter({ ...EMPTY_FILTERS, stepStates: ['PENDING'] })).toBe(true);
  });
});

describe('the list as one call', () => {
  it('leaves out what is not set', () => {
    expect(toParticipantQuery(EMPTY_FILTERS)).toEqual({});
  });

  it('asks for a step only with a step state: the backend ignores it otherwise', () => {
    expect(toParticipantQuery({ ...EMPTY_FILTERS, stepId: STEP })).toEqual({});
    expect(toParticipantQuery(FILTERED)).toEqual({
      phrases: ['asha', 'rao'],
      invitationStatus: ['INVITED', 'ACCEPTED'],
      stepState: ['REJECTED'],
      stepId: STEP,
    });
  });

  it('every order ends in the login name, which no two participants share', () => {
    const byName = participantsListQuery({
      filters: EMPTY_FILTERS,
      sort: DEFAULT_SORT,
      pageIndex: 2,
      pageSize: 16,
    });
    const byLogin = participantsListQuery({
      filters: EMPTY_FILTERS,
      sort: { property: 'loginName', descending: true },
      pageIndex: 0,
      pageSize: 32,
    });

    expect(byName).toEqual({ sort: ['name,asc', 'loginName,asc'], page: 2, size: 16 });
    expect(byLogin).toEqual({ sort: ['loginName,desc'], page: 0, size: 32 });
  });

  it('the header of the name column sorts by the name; the login name has no column', () => {
    expect(sortOfTable([{ id: 'name', desc: true }])).toEqual({
      property: 'name',
      descending: true,
    });
    expect(sortOfTable([])).toEqual(DEFAULT_SORT);
    expect(sortOfTable([{ id: 'steps', desc: false }])).toEqual(DEFAULT_SORT);
    expect(tableSortOf({ property: 'name', descending: false })).toEqual([
      { id: 'name', desc: false },
    ]);
    expect(tableSortOf({ property: 'loginName', descending: false })).toEqual([]);
  });
});
