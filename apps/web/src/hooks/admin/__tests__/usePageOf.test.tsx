import { act, renderHook } from '@testing-library/react';

import { usePageOf } from '../usePageOf';

describe('usePageOf', () => {
  it('begins at the first page and turns to the page asked for', () => {
    const { result } = renderHook(() => usePageOf('drafts'));
    expect(result.current.pageIndex).toBe(0);

    act(() => result.current.setPageIndex(3));

    expect(result.current.pageIndex).toBe(3);
    expect(result.current.pageKey).toBe('drafts/3');
  });

  it('begins at the first page again when the list is another one', () => {
    const { result, rerender } = renderHook(({ list }) => usePageOf(list), {
      initialProps: { list: 'drafts' },
    });
    act(() => result.current.setPageIndex(3));

    rerender({ list: 'live' });

    expect(result.current.pageIndex).toBe(0);
    expect(result.current.pageKey).toBe('live/0');
  });

  it('does not come back to the old page when the first list is shown again', () => {
    const { result, rerender } = renderHook(({ list }) => usePageOf(list), {
      initialProps: { list: 'drafts' },
    });
    act(() => result.current.setPageIndex(3));
    rerender({ list: 'live' });
    act(() => result.current.setPageIndex(1));

    rerender({ list: 'drafts' });

    expect(result.current.pageIndex).toBe(0);
  });
});
