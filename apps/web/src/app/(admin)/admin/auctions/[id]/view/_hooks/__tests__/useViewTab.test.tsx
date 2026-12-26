import { act, renderHook } from '@testing-library/react';

import type { ViewTab } from '../../_lib/stage';
import { useViewTab } from '../useViewTab';

const replace = jest.fn();
let address = '';
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => '/admin/auctions/a1/view',
  useSearchParams: () => new URLSearchParams(address),
}));

const OFFERED: ViewTab[] = ['overview', 'rules', 'people'];

beforeEach(() => {
  address = '';
  replace.mockClear();
});

/** The address the hook asked the router for last. */
function lastAddressAsked(): string {
  const [url] = replace.mock.calls.at(-1) as [string];
  return url;
}

describe('useViewTab', () => {
  it('opens the tab the address names', () => {
    address = 'tab=rules';

    const { result } = renderHook(() => useViewTab(OFFERED));

    expect(result.current.tab).toBe('rules');
    expect(result.current.namesParticipant).toBe(false);
  });

  it('opens the participants for an address that names a participant and no tab, as an email’s link does', () => {
    address = 'participant=p1&step=s1';

    const { result } = renderHook(() => useViewTab(OFFERED));

    expect(result.current.tab).toBe('people');
    expect(result.current.namesParticipant).toBe(true);
    expect(replace).not.toHaveBeenCalled();
  });

  it('keeps the overview for a viewer who is not offered the participants, and says that one is named', () => {
    address = 'participant=p1&step=s1';

    const { result } = renderHook(() => useViewTab(['overview', 'rules']));

    expect(result.current.tab).toBe('overview');
    expect(result.current.namesParticipant).toBe(true);
  });

  it('leaves the named participant behind when another tab is opened', () => {
    address = 'participant=p1&step=s1';
    const { result } = renderHook(() => useViewTab(['overview', 'rules']));

    act(() => result.current.setTab('rules'));

    expect(lastAddressAsked()).toBe('/admin/auctions/a1/view?tab=rules');
  });

  it('keeps what else the address holds when the participants are opened', () => {
    address = 'tab=rules&stepState=SUBMITTED';
    const { result } = renderHook(() => useViewTab(OFFERED));

    act(() => result.current.setTab('people'));

    expect(lastAddressAsked()).toBe('/admin/auctions/a1/view?tab=people&stepState=SUBMITTED');
  });
});
