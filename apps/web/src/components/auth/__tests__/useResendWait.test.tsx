import { act, renderHook } from '@testing-library/react';

import { RESEND_WAIT_SECONDS, useResendWait } from '../useResendWait';

beforeEach(() => jest.useFakeTimers({ now: new Date('2026-12-25T10:00:00Z') }));
afterEach(() => jest.useRealTimers());

describe('useResendWait', () => {
  test('nothing to wait for until a code was sent', () => {
    const { result } = renderHook(() => useResendWait());

    expect(result.current.secondsLeft).toBe(0);
  });

  test('counts the minute down, second by second, and ends at zero', () => {
    const { result } = renderHook(() => useResendWait());

    act(() => result.current.start());
    expect(result.current.secondsLeft).toBe(RESEND_WAIT_SECONDS);

    act(() => jest.advanceTimersByTime(18_000));
    expect(result.current.secondsLeft).toBe(42);

    act(() => jest.advanceTimersByTime(42_000));
    expect(result.current.secondsLeft).toBe(0);

    act(() => jest.advanceTimersByTime(5_000));
    expect(result.current.secondsLeft).toBe(0);
  });

  test('a new code starts the minute again', () => {
    const { result } = renderHook(() => useResendWait());

    act(() => result.current.start());
    act(() => jest.advanceTimersByTime(50_000));
    act(() => result.current.start());

    expect(result.current.secondsLeft).toBe(RESEND_WAIT_SECONDS);
  });
});
