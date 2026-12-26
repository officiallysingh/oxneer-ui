import { act, renderHook } from '@testing-library/react';

import { usePeopleFilters } from '../usePeopleFilters';

const replace = jest.fn();
let address = '';
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => '/admin/auctions/a1/view',
  useSearchParams: () => new URLSearchParams(address),
}));

beforeEach(() => {
  address = 'tab=people';
  replace.mockClear();
});

/** The address the hook asked the router for last, without the path. */
function lastAddressAsked(): string {
  const [url] = replace.mock.calls.at(-1) as [string];
  return url.split('?')[1] ?? '';
}

describe('usePeopleFilters', () => {
  it('begins with the filters the address names', () => {
    address = 'tab=people&stepState=SUBMITTED&phrases=asha';

    const { result } = renderHook(() => usePeopleFilters());

    expect(result.current.filters).toMatchObject({ phrases: ['asha'], stepStates: ['SUBMITTED'] });
    expect(replace).not.toHaveBeenCalled();
  });

  it('writes a change into the address, beside the open tab', () => {
    const { result } = renderHook(() => usePeopleFilters());

    act(() => result.current.updateFilters({ invitationStatuses: ['INVITED'] }));

    expect(lastAddressAsked()).toBe('tab=people&invitationStatus=INVITED');
    expect(replace).toHaveBeenLastCalledWith(expect.any(String), { scroll: false });
  });

  it('keeps both of two changes made before the address has followed the first', () => {
    const { result } = renderHook(() => usePeopleFilters());

    // The router answers later: the address the hook reads is still the old one.
    act(() => result.current.updateFilters({ invitationStatuses: ['INVITED'] }));
    act(() => result.current.updateFilters({ stepStates: ['PENDING'] }));

    expect(result.current.filters).toMatchObject({
      invitationStatuses: ['INVITED'],
      stepStates: ['PENDING'],
    });
    expect(lastAddressAsked()).toBe('tab=people&invitationStatus=INVITED&stepState=PENDING');
  });

  it('asks the router for nothing once the address says what the filters say', () => {
    const { result, rerender } = renderHook(() => usePeopleFilters());
    act(() => result.current.updateFilters({ phrases: ['asha'] }));
    replace.mockClear();

    address = 'tab=people&phrases=asha';
    rerender();

    expect(replace).not.toHaveBeenCalled();
  });

  it('takes every filter off, and leaves the tab', () => {
    address = 'tab=people&stepState=SUBMITTED';
    const { result } = renderHook(() => usePeopleFilters());

    act(() => result.current.resetFilters());

    expect(result.current.filters.stepStates).toEqual([]);
    expect(lastAddressAsked()).toBe('tab=people');
  });
});
