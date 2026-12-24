import { act, renderHook } from '@testing-library/react';

import { useNameAvailability } from '../useNameAvailability';

const NAME_PATTERN = /^[a-z.]+$/;

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

/** Lets the wait before the check pass, and the check answer. */
async function waitForTheCheck() {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(500);
  });
}

function availabilityOf(name: string, check: (name: string) => Promise<unknown>) {
  return renderHook(() => useNameAvailability(name, { check, pattern: NAME_PATTERN })).result;
}

describe('useNameAvailability', () => {
  it('says "taken" for a name the backend has, and "available" for one it has not', async () => {
    const taken = availabilityOf('asha.rao', () => Promise.resolve(true));
    const free = availabilityOf('asha.rau', () => Promise.resolve(false));
    expect(taken.current).toBe('checking');

    await waitForTheCheck();

    expect(taken.current).toBe('taken');
    expect(free.current).toBe('available');
  });

  it('reads the wrapped answers of the older calls', async () => {
    const taken = availabilityOf('asha.rao', () => Promise.resolve({ exists: true }));

    await waitForTheCheck();

    expect(taken.current).toBe('taken');
  });

  it('does not call a name free when the check could not be made', async () => {
    const unknown = availabilityOf('asha.rao', () => Promise.reject(new Error('no connection')));

    await waitForTheCheck();

    expect(unknown.current).toBe('idle');
  });

  it('does not ask for a name that is not well formed', async () => {
    const check = jest.fn(() => Promise.resolve(false));
    const malformed = availabilityOf('Asha Rao', check);

    await waitForTheCheck();

    expect(malformed.current).toBe('idle');
    expect(check).not.toHaveBeenCalled();
  });
});
