import type { ReactNode } from 'react';
import {
  getAuction,
  getSetupSummary,
  type Auction,
  type AuctionStatusName,
  type Versioned,
  type Written,
} from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';

import { auctionIn, newQueryClient, notedRoutes, refused } from '../../testing/auction-testing';
import { isAnsweredBySetup, useOpenedAuctionSetup } from '../useAuctionSetup';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getAuction: jest.fn(),
  getSetupSummary: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const readAuction = jest.mocked(getAuction);
const readSummary = jest.mocked(getSetupSummary);

// As the backend answered them (recorded in packages/api/src/auction-setup/__tests__/answers).
const CHANGED = refused(
  409,
  'resource-changed',
  'This was changed after you opened it. Reload it and make your change again',
);
const FROZEN = refused(409, 'auction-setup-frozen', 'Auction update not allowed at this stage');

function auctionAt(
  etag: string,
  title = 'Vintage watch',
  status: AuctionStatusName = 'DRAFT',
): Versioned<Auction> {
  const updateAllowed = status === 'DRAFT' || status === 'SCHEDULED';
  return { data: { ...auctionIn(status, title), updateAllowed }, etag };
}

/** A write that answers this version, and notes the version it was sent with. */
function answering(etag: string | null) {
  return jest.fn(async (ifMatch: string): Promise<Written> => {
    void ifMatch;
    return { etag };
  });
}

let client: QueryClient;

beforeEach(() => {
  jest.resetAllMocks();
  client = newQueryClient(notedRoutes());
  jest.spyOn(toast, 'error').mockImplementation(() => '');
  readSummary.mockResolvedValue({ publishable: false, steps: {} });
});

afterEach(() => {
  client.clear();
  jest.restoreAllMocks();
});

function renderSetup(opened: Versioned<Auction>) {
  readAuction.mockResolvedValue(opened);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useOpenedAuctionSetup(opened), { wrapper }).result;
}

describe('the version the wizard sends', () => {
  test('is the one the auction was opened at, then the one its own save answered', async () => {
    const setup = renderSetup(auctionAt('"1"'));
    const first = answering('"2"');
    const second = answering('"3"');

    await act(() => setup.current.save(first));
    await act(() => setup.current.save(second));

    expect(first).toHaveBeenCalledWith('"1"');
    expect(second).toHaveBeenCalledWith('"2"');
  });

  test('two saves at once: the second waits, and sends the version the first answered', async () => {
    const setup = renderSetup(auctionAt('"1"'));
    const first = answering('"2"');
    const second = answering('"3"');

    await act(async () => {
      await Promise.all([setup.current.save(first), setup.current.save(second)]);
    });

    expect(second).toHaveBeenCalledWith('"2"');
  });

  test('a save after a refused one still goes out, with the version that holds', async () => {
    const setup = renderSetup(auctionAt('"1"'));
    const invalid = jest.fn(async () => {
      throw refused(400, 'method-argument-not-valid-exception', 'Invalid');
    });
    const next = answering('"2"');

    await act(async () => {
      await Promise.all([
        setup.current.save(invalid).catch(() => undefined),
        setup.current.save(next),
      ]);
    });

    expect(next).toHaveBeenCalledWith('"1"');
  });

  test('a call that answers no version: the auction is read for it', async () => {
    const setup = renderSetup(auctionAt('"1"'));
    readAuction.mockResolvedValue(auctionAt('"5"'));
    const next = answering('"6"');

    await act(() => setup.current.save(answering(null)));
    await act(() => setup.current.save(next));

    expect(next).toHaveBeenCalledWith('"5"');
  });

  test('is not moved by a read in the background, which is told as "changed elsewhere"', async () => {
    const setup = renderSetup(auctionAt('"1"'));
    expect(setup.current.changedElsewhere).toBe(false);

    readAuction.mockResolvedValue(auctionAt('"2"', 'Renamed by a colleague'));
    await act(() => client.invalidateQueries());
    await waitFor(() => expect(setup.current.changedElsewhere).toBe(true));

    // The screens show what is saved now, and the forms stay as they were filled.
    expect(setup.current.auction.title).toBe('Renamed by a colleague');
    expect(setup.current.filledFrom.title).toBe('Vintage watch');
    const write = jest.fn(async () => {
      throw CHANGED;
    });
    await act(() => setup.current.save(write).catch(() => undefined));
    expect(write).toHaveBeenCalledWith('"1"');
  });

  test('the wizard’s own save is not "changed elsewhere"', async () => {
    const setup = renderSetup(auctionAt('"1"'));
    readAuction.mockResolvedValue(auctionAt('"2"'));

    await act(() => setup.current.save(answering('"2"')));
    await waitFor(() => expect(setup.current.auction).toBeDefined());

    expect(setup.current.changedElsewhere).toBe(false);
  });
});

describe('a save refused for something the app answers everywhere', () => {
  test('a missing permission is handed to the app, which says so', async () => {
    const routes = notedRoutes();
    client = newQueryClient(routes);
    const setup = renderSetup(auctionAt('"1"'));
    const denied = jest.fn(async (): Promise<Written> => {
      throw refused(403, 'authorization-denied-exception', 'Access denied');
    });

    await act(async () => {
      await setup.current.save(denied).catch(() => undefined);
    });

    expect(routes.accessDenied).toHaveBeenCalledTimes(1);
    expect(setup.current.saving).toBe(false);
  });

  test('two changes at the same moment are handed to the app too, and the refusal still reaches the screen', async () => {
    const routes = notedRoutes();
    client = newQueryClient(routes);
    const setup = renderSetup(auctionAt('"1"'));
    const collided = refused(409, 'concurrency-failure-exception', 'Try again');

    let thrown: unknown;
    await act(async () => {
      thrown = await setup.current
        .save(async (): Promise<Written> => {
          throw collided;
        })
        .catch((error: unknown) => error);
    });

    expect(routes.changedAtTheSameMoment).toHaveBeenCalledTimes(1);
    expect(thrown).toBe(collided);
  });

  test('a setup changed elsewhere is the wizard’s own to answer: the app is not asked', async () => {
    const routes = notedRoutes();
    client = newQueryClient(routes);
    const setup = renderSetup(auctionAt('"1"'));

    await act(async () => {
      await setup.current
        .save(async (): Promise<Written> => {
          throw CHANGED;
        })
        .catch(() => undefined);
    });

    expect(setup.current.conflict).toBe(true);
    for (const route of Object.values(routes)) expect(route).not.toHaveBeenCalled();
  });
});

describe('saves one after another', () => {
  test('are not "changed elsewhere", even before the auction is read again', async () => {
    const setup = renderSetup(auctionAt('"1"'));
    // The read after a save has not answered yet.
    readAuction.mockReturnValue(new Promise(() => undefined));

    await act(() => setup.current.save(answering('"2"')));
    await act(() => setup.current.save(answering('"3"')));

    expect(setup.current.changedElsewhere).toBe(false);
  });

  test('the setup says while one is on its way', async () => {
    const setup = renderSetup(auctionAt('"1"'));
    let answer: (written: Written) => void = () => undefined;
    const slow = () => new Promise<Written>((resolve) => (answer = resolve));
    expect(setup.current.saving).toBe(false);

    let sending: Promise<Written> = Promise.resolve({ etag: null });
    act(() => {
      sending = setup.current.save(slow);
    });
    await waitFor(() => expect(setup.current.saving).toBe(true));

    await act(async () => {
      answer({ etag: '"2"' });
      await sending;
    });
    expect(setup.current.saving).toBe(false);
  });

  test('a refused one is over too', async () => {
    const setup = renderSetup(auctionAt('"1"'));
    const invalid = jest.fn(async () => {
      throw refused(400, 'method-argument-not-valid-exception', 'Invalid');
    });

    await act(() => setup.current.save(invalid).catch(() => undefined));

    expect(setup.current.saving).toBe(false);
  });
});

describe('a change of the auction’s files, which is not sent as a save', () => {
  test('answers the setup’s next version, and the next save sends it', async () => {
    const setup = renderSetup(auctionAt('"1"'));
    const next = answering('"3"');

    act(() => setup.current.takeVersion('"2"'));
    await act(() => setup.current.save(next));

    expect(next).toHaveBeenCalledWith('"2"');
  });

  test('several in a row are not "changed elsewhere", even before the auction is read again', () => {
    const setup = renderSetup(auctionAt('"1"'));
    readAuction.mockReturnValue(new Promise(() => undefined));

    act(() => setup.current.takeVersion('"2"'));
    act(() => setup.current.takeVersion('"3"'));

    expect(setup.current.changedElsewhere).toBe(false);
  });

  test('a colleague’s change read after it is still told', async () => {
    const setup = renderSetup(auctionAt('"1"'));
    readAuction.mockResolvedValue(auctionAt('"3"', 'Renamed by a colleague'));

    act(() => setup.current.takeVersion('"2"'));

    await waitFor(() => expect(setup.current.changedElsewhere).toBe(true));
  });

  test('made after a change elsewhere: its version is not taken, so the next save is refused and overwrites nothing', async () => {
    const setup = renderSetup(auctionAt('"1"'));
    // A colleague's save made version 2; the upload, which is checked against no version, made 3.
    readAuction.mockResolvedValue(auctionAt('"3"', 'Renamed by a colleague'));
    const next = answering('"4"');

    act(() => setup.current.takeVersion('"3"'));

    await waitFor(() => expect(setup.current.changedElsewhere).toBe(true));
    await act(() => setup.current.save(next));
    expect(next).toHaveBeenCalledWith('"1"');
  });

  test('the setup holds whether one is on its way', () => {
    const setup = renderSetup(auctionAt('"1"'));
    expect(setup.current.filesChanging).toBe(false);

    act(() => setup.current.setFilesChanging(true));

    expect(setup.current.filesChanging).toBe(true);
  });
});

describe('a save refused because the setup changed elsewhere', () => {
  async function refusedSetup() {
    const setup = renderSetup(auctionAt('"1"'));
    readAuction.mockResolvedValue(auctionAt('"4"', 'Renamed by a colleague'));
    const thrown = await act(() =>
      setup.current
        .save(async () => {
          throw CHANGED;
        })
        .catch((error: unknown) => error),
    );
    return { setup, thrown };
  }

  test('opens the conflict, and is thrown to the screen, which leaves it to the wizard', async () => {
    const { setup, thrown } = await refusedSetup();

    expect(setup.current.conflict).toBe(true);
    expect(thrown).toBe(CHANGED);
    expect(isAnsweredBySetup(thrown)).toBe(true);
  });

  test('reload keeping what was typed: the newer version is taken with its values, and the forms are not started anew', async () => {
    const { setup } = await refusedSetup();
    const openedWith = setup.current.filledFrom;

    await act(() => setup.current.reload('keep'));

    expect(setup.current.conflict).toBe(false);
    // The forms stay, with what was typed; under it they take what was read.
    expect(setup.current.fill).toBe(0);
    expect(setup.current.filledFrom).not.toBe(openedWith);
    expect(setup.current.filledFrom.title).toBe('Renamed by a colleague');
    const next = answering('"5"');
    await act(() => setup.current.save(next));
    expect(next).toHaveBeenCalledWith('"4"');
  });

  test('reload discarding what was typed: the forms are filled from what was read', async () => {
    const { setup } = await refusedSetup();

    await act(() => setup.current.reload('discard'));

    expect(setup.current.conflict).toBe(false);
    expect(setup.current.fill).toBe(1);
    expect(setup.current.filledFrom.title).toBe('Renamed by a colleague');
  });

  test('a reload that cannot read: the conflict stays open, and the problem is said', async () => {
    const { setup } = await refusedSetup();
    readAuction.mockRejectedValue(refused(503, 'service-unavailable', 'Try again in a moment'));

    await act(() => setup.current.reload('keep'));

    expect(setup.current.conflict).toBe(true);
    expect(toast.error).toHaveBeenCalledWith('Try again in a moment');
  });
});

describe('a frozen setup', () => {
  test('a draft and a scheduled auction can be changed', () => {
    expect(renderSetup(auctionAt('"1"', 'Watch', 'SCHEDULED')).current.frozen).toBe(false);
  });

  test('a published auction is frozen, as the auction itself says', () => {
    const setup = renderSetup(auctionAt('"7"', 'Watch', 'PUBLISHED'));

    expect(setup.current.frozen).toBe(true);
    expect(setup.current.status).toBe('PUBLISHED');
  });

  test('published under the wizard: the refused save reads the auction again, and it is frozen', async () => {
    const setup = renderSetup(auctionAt('"1"'));
    readAuction.mockResolvedValue(auctionAt('"2"', 'Vintage watch', 'PUBLISHED'));

    const thrown = await act(() =>
      setup.current
        .save(async () => {
          throw FROZEN;
        })
        .catch((error: unknown) => error),
    );

    expect(isAnsweredBySetup(thrown)).toBe(true);
    expect(setup.current.conflict).toBe(false);
    await waitFor(() => expect(setup.current.frozen).toBe(true));
  });
});

describe('the setup summary', () => {
  test('is read with the auction, and again after every save', async () => {
    const setup = renderSetup(auctionAt('"1"'));
    await waitFor(() => expect(setup.current.summary).toEqual({ publishable: false, steps: {} }));

    readSummary.mockResolvedValue({ publishable: true, steps: {} });
    await act(() => setup.current.save(answering('"2"')));

    await waitFor(() => expect(setup.current.summary?.publishable).toBe(true));
  });

  test('gives the line of each saved rule by its id, and says while it is read again after a save', async () => {
    const lineOf = (text: string) => ({
      steps: { AWARD: { points: [{ kind: 'POLICY' as const, id: 'p1', text }] } },
    });
    readSummary.mockResolvedValue(lineOf('A tie is broken at random'));
    const setup = renderSetup(auctionAt('"1"'));
    await waitFor(() =>
      expect(setup.current.savedLines.get('p1')).toBe('A tie is broken at random'),
    );
    expect(setup.current.readingAgain).toBe(false);

    // The summary read after the save is held back: until it is there the setup says so.
    let answerSummary: () => void = () => {};
    readSummary.mockReturnValue(
      new Promise((resolve) => {
        answerSummary = () => resolve(lineOf('The earliest bid wins a tie'));
      }),
    );
    await act(() => setup.current.save(answering('"2"')));
    expect(setup.current.readingAgain).toBe(true);

    await act(async () => answerSummary());
    await waitFor(() => expect(setup.current.readingAgain).toBe(false));
    expect(setup.current.savedLines.get('p1')).toBe('The earliest bid wins a tie');
  });

  test('that cannot be read is said so, and can be read again', async () => {
    readSummary.mockRejectedValue(refused(503, 'service-unavailable', 'Try again in a moment'));
    const setup = renderSetup(auctionAt('"1"'));
    await waitFor(() => expect(setup.current.summaryFailed).toBe(true));

    readSummary.mockResolvedValue({ publishable: true, steps: {} });
    act(() => setup.current.readSummaryAgain());

    await waitFor(() => expect(setup.current.summary?.publishable).toBe(true));
    expect(setup.current.summaryFailed).toBe(false);
  });
});
