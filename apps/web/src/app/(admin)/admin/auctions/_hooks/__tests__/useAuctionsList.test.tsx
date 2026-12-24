import type { ReactNode } from 'react';
import {
  ApiProblem,
  listAuctions,
  type Auction,
  type AuctionStatusName,
  type Page,
} from '@oxneer/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';

import { POLL } from '@/lib/polling';

import { EMPTY_FILTERS, type AuctionsFilters } from '../../_lib/auctions-filters';
import { auctionQueries } from '../auctionQueries';
import { useAuctionsList } from '../useAuctionsList';
import { useAuctionStatusCounts } from '../useAuctionStatusCounts';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  listAuctions: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const read = jest.mocked(listAuctions);

const UNREACHABLE = new ApiProblem({
  status: 0,
  code: 'network',
  title: 'No connection',
  detail: 'The server could not be reached',
});

function auction(id: string, status: AuctionStatusName): Auction {
  return { id, title: id, status: { type: { [status]: status } } } as unknown as Auction;
}

function pageOf(auctions: Auction[], totalPages = 1, totalRecords = auctions.length) {
  return { content: auctions, page: { totalPages, totalRecords } } as Page<Auction>;
}

let client: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function renderList(filters: AuctionsFilters = EMPTY_FILTERS) {
  return renderHook((props: { filters: AuctionsFilters }) => useAuctionsList(props.filters), {
    wrapper,
    initialProps: { filters },
  });
}

/** The reads of a page of rows, not those of a tab's count. */
function rowReads() {
  return read.mock.calls.filter(([, query]) => query?.size !== 1);
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  read.mockReset();
});

afterEach(() => client.clear());

describe('useAuctionsList', () => {
  it('reads the first page of the filters, with the unit that holds the opening price', async () => {
    read.mockResolvedValue(pageOf([auction('a', 'DRAFT')], 3, 40));

    const { result } = renderList({ ...EMPTY_FILTERS, status: 'ended', phrases: ['watch'] });
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(read).toHaveBeenCalledWith(
      {},
      {
        phrases: ['watch'],
        statuses: ['SETTLED', 'FAILED', 'UNFULFILLED', 'CANCELLED'],
        page: 0,
        size: 16,
      },
      ['unit'],
    );
    expect(result.current.auctions.map((row) => row.id)).toEqual(['a']);
    expect(result.current.totalRecords).toBe(40);
    expect(result.current.totalPages).toBe(3);
    expect(result.current.problem).toBeNull();
  });

  it('turns the page, and begins at the first page again under other filters', async () => {
    read.mockResolvedValue(pageOf([auction('a', 'DRAFT')], 5, 80));
    const { result, rerender } = renderList();
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.setPageIndex(2));
    await waitFor(() => expect(rowReads().at(-1)?.[1]).toMatchObject({ page: 2, size: 16 }));

    rerender({ filters: { ...EMPTY_FILTERS, status: 'live' } });
    await waitFor(() =>
      expect(rowReads().at(-1)?.[1]).toMatchObject({ page: 0, statuses: ['LIVE'] }),
    );
    expect(result.current.pageIndex).toBe(0);
  });

  it('begins at the first page again with another page size', async () => {
    read.mockResolvedValue(pageOf([auction('a', 'DRAFT')], 5, 80));
    const { result } = renderList();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    act(() => result.current.setPageIndex(2));

    act(() => result.current.setPageSize(32));

    await waitFor(() => expect(rowReads().at(-1)?.[1]).toMatchObject({ page: 0, size: 32 }));
    expect(result.current.pageIndex).toBe(0);
  });

  it('turns to the last page there is when the page shown is gone', async () => {
    read.mockImplementation((_api, query) =>
      Promise.resolve(
        query?.page === 2 ? pageOf([], 2, 20) : pageOf([auction('a', 'DRAFT')], 3, 40),
      ),
    );
    const { result } = renderList();
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.setPageIndex(2));

    await waitFor(() => expect(result.current.pageIndex).toBe(1));
  });

  it('says why nothing could be read, and has no rows to show', async () => {
    read.mockRejectedValue(UNREACHABLE);

    const { result } = renderList();
    await waitFor(() => expect(result.current.problem).toBe(UNREACHABLE));

    expect(result.current.hasRowsReadBefore).toBe(false);
    expect(result.current.auctions).toEqual([]);
    expect(result.current.isLoading).toBe(false);
  });

  it('keeps the rows read before when a later read fails', async () => {
    read.mockResolvedValue(pageOf([auction('a', 'LIVE')]));
    const { result } = renderList();
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    read.mockRejectedValue(UNREACHABLE);
    await act(() => result.current.refresh());

    await waitFor(() => expect(result.current.problem).toBe(UNREACHABLE));
    expect(result.current.hasRowsReadBefore).toBe(true);
    expect(result.current.auctions.map((row) => row.id)).toEqual(['a']);
  });

  it('reads everything about auctions again on a refresh', async () => {
    read.mockResolvedValue(pageOf([auction('a', 'DRAFT')]));
    const readAgain = jest.spyOn(client, 'invalidateQueries');
    const { result } = renderList();
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(() => result.current.refresh());

    expect(readAgain).toHaveBeenCalledWith({ queryKey: auctionQueries.all });
  });

  describe('the tabs’ counts', () => {
    async function listRead(first: Page<Auction>) {
      read.mockResolvedValue(first);
      const readAgain = jest.spyOn(client, 'invalidateQueries');
      const rendered = renderList();
      await waitFor(() => expect(rendered.result.current.isLoading).toBe(false));
      return { ...rendered, readAgain };
    }

    async function readRowsAgain(next: Page<Auction>) {
      read.mockResolvedValue(next);
      await act(() => client.refetchQueries({ queryKey: ['auctions', 'list'] }));
    }

    it('are read again when a row has another status than at the read before', async () => {
      const { readAgain } = await listRead(
        pageOf([auction('a', 'PUBLISHED'), auction('b', 'LIVE')]),
      );
      expect(readAgain).not.toHaveBeenCalled();

      await readRowsAgain(pageOf([auction('a', 'LIVE'), auction('b', 'LIVE')]));

      await waitFor(() =>
        expect(readAgain).toHaveBeenCalledWith({ queryKey: auctionQueries.counts }),
      );
    });

    it('are read again when the page holds other auctions than before', async () => {
      const { readAgain } = await listRead(pageOf([auction('a', 'DRAFT'), auction('b', 'DRAFT')]));

      // As many auctions, in the same statuses: a new one came first and pushed the last one out.
      await readRowsAgain(pageOf([auction('new', 'DRAFT'), auction('a', 'DRAFT')]));

      await waitFor(() =>
        expect(readAgain).toHaveBeenCalledWith({ queryKey: auctionQueries.counts }),
      );
    });

    it('are left alone while the rows stay as they were', async () => {
      const { readAgain } = await listRead(pageOf([auction('a', 'LIVE')]));

      await readRowsAgain(pageOf([auction('a', 'LIVE')]));

      expect(readAgain).not.toHaveBeenCalled();
    });

    it('are left alone when the rows differ because the page was turned', async () => {
      read.mockImplementation((_api, query) =>
        Promise.resolve(pageOf([auction(`on-page-${query?.page}`, 'DRAFT')], 3, 40)),
      );
      const readAgain = jest.spyOn(client, 'invalidateQueries');
      const { result } = renderList();
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      act(() => result.current.setPageIndex(1));
      await waitFor(() => expect(result.current.auctions[0]?.id).toBe('on-page-1'));

      expect(readAgain).not.toHaveBeenCalled();
    });
  });
});

describe('how often the list is read again', () => {
  function intervalFor(page: Page<Auction> | undefined) {
    const { refetchInterval } = auctionQueries.list({});
    if (typeof refetchInterval !== 'function')
      throw new Error('The list has no rule for its reads');
    return refetchInterval({ state: { data: page } } as Parameters<typeof refetchInterval>[0]);
  }

  it('is fast while an auction on the page is live, and never once all have ended', () => {
    expect(intervalFor(pageOf([auction('a', 'LIVE'), auction('b', 'DRAFT')]))).toBe(POLL.liveList);
    expect(intervalFor(pageOf([auction('a', 'DRAFT')]))).toBe(POLL.adminList);
    expect(intervalFor(pageOf([auction('a', 'FAILED'), auction('b', 'SETTLED')]))).toBe(false);
  });
});

describe('useAuctionStatusCounts', () => {
  it('asks the backend for the total of each tab, with one auction a tab', async () => {
    read.mockImplementation((_api, query) =>
      Promise.resolve(pageOf([], 1, query?.statuses ? query.statuses.length : 99)),
    );

    const { result } = renderHook(() => useAuctionStatusCounts(), { wrapper });
    expect(result.current).toEqual({});
    await waitFor(() => expect(result.current.ended).toBe(4));

    expect(result.current).toEqual({
      all: 99,
      draft: 2,
      upcoming: 1,
      live: 1,
      closed: 1,
      awarded: 1,
      ended: 4,
    });
    expect(read).toHaveBeenCalledTimes(7);
    expect(read).toHaveBeenCalledWith({}, { statuses: ['DRAFT', 'SCHEDULED'], page: 0, size: 1 });
    expect(read).toHaveBeenCalledWith({}, { statuses: undefined, page: 0, size: 1 });
    expect(read).toHaveBeenCalledWith({}, { statuses: ['CLOSED'], page: 0, size: 1 });
    for (const [, query] of read.mock.calls) expect(query).toMatchObject({ page: 0, size: 1 });
  });

  it('reads the counts again every half minute', () => {
    expect(auctionQueries.count(['LIVE']).refetchInterval).toBe(POLL.adminList);
    // A count is found under the key the list invalidates when a row moved.
    const [first, second] = auctionQueries.count(['LIVE']).queryKey;
    expect([first, second]).toEqual([...auctionQueries.counts]);
    expect(auctionQueries.count(['LIVE']).queryKey.slice(0, 1)).toEqual([...auctionQueries.all]);
  });
});
