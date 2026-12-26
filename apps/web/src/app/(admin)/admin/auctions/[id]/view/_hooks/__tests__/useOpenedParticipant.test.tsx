import { act, renderHook } from '@testing-library/react';

import { useOpenedParticipant } from '../useOpenedParticipant';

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

describe('useOpenedParticipant', () => {
  it('has nobody open while the address names nobody', () => {
    const { result } = renderHook(() => useOpenedParticipant());

    expect(result.current.participantId).toBeNull();
    expect(result.current.stepId).toBeNull();
    expect(replace).not.toHaveBeenCalled();
  });

  it('reads the participant and the step the address names', () => {
    address = 'tab=people&participant=p1&step=s2';

    const { result } = renderHook(() => useOpenedParticipant());

    expect(result.current).toMatchObject({ participantId: 'p1', stepId: 's2' });
  });

  it('writes the opened participant into the address, beside the tab and the filters', () => {
    address = 'tab=people&stepState=SUBMITTED';
    const { result } = renderHook(() => useOpenedParticipant());

    act(() => result.current.open('p1'));

    expect(lastAddressAsked()).toBe('tab=people&stepState=SUBMITTED&participant=p1');
    expect(replace).toHaveBeenLastCalledWith(expect.any(String), { scroll: false });
  });

  it('names the step to open on when one is given', () => {
    const { result } = renderHook(() => useOpenedParticipant());

    act(() => result.current.open('p1', 's2'));

    expect(lastAddressAsked()).toBe('tab=people&participant=p1&step=s2');
  });

  it('forgets the step of the participant before when another is opened without one', () => {
    address = 'tab=people&participant=p1&step=s2';
    const { result } = renderHook(() => useOpenedParticipant());

    act(() => result.current.open('p9'));

    expect(lastAddressAsked()).toBe('tab=people&participant=p9');
  });

  it('takes the participant and the step out of the address on closing, and keeps the rest', () => {
    address = 'tab=people&participant=p1&step=s2&phrases=asha';
    const { result } = renderHook(() => useOpenedParticipant());

    act(() => result.current.close());

    expect(lastAddressAsked()).toBe('tab=people&phrases=asha');
  });

  it('stays on the participants when a detail opened by an email’s link, which names no tab, is closed', () => {
    address = 'participant=p1&step=s1';
    const { result } = renderHook(() => useOpenedParticipant());

    act(() => result.current.close());

    expect(lastAddressAsked()).toBe('tab=people');
  });
});
