import { createAuction, updateAuction, type Auctioneer } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';

import { auctionCreationOf } from '../../_lib/wizard/basics';
import { initialWizardState, type BasicsState } from '../../_lib/wizard/types';
import { newQueryClient, notedRoutes, refused } from '../../testing/auction-testing';
import { saveReservePrice } from '../reserveSave';
import type { AuctionSetup } from '../useAuctionSetup';
import { useBasicsForm } from '../useBasicsForm';

const mockRouter = { push: jest.fn(), replace: jest.fn() };
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));
jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  createAuction: jest.fn(),
  updateAuction: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));
jest.mock('../reserveSave', () => ({ saveReservePrice: jest.fn() }));

const create = jest.mocked(createAuction);
const update = jest.mocked(updateAuction);
const reserveSave = jest.mocked(saveReservePrice);

const KIRAN: Auctioneer = {
  username: 'kiran.shah',
  firstName: 'Kiran',
  lastName: 'Shah',
  emailId: 'kiran.shah@example.com',
  enabled: true,
  deleted: false,
};
const COMPLETE: BasicsState = {
  ...initialWizardState.basics,
  title: 'Vintage watch',
  description: 'A watch from 1962',
  referenceId: 'REF-1',
  unitName: 'Watch',
  openingPrice: '10000',
  items: [{ id: 'listing-1', name: 'Watch', quantity: '1' }],
  auctioneers: [KIRAN],
  subCategories: [
    { id: 'sub-1', name: 'Mobiles', categoryId: 'cat-1', categoryName: 'Electronics' },
  ],
};

/** The setup of a saved auction: a change is sent with the version it holds. */
const SETUP = {
  auctionId: 'a1',
  save: jest.fn((write: (ifMatch: string) => Promise<unknown>) => write('"7"')),
} as unknown as AuctionSetup;

let routes = notedRoutes();
let client = newQueryClient(routes);
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
const formOf = (initial: BasicsState, setup: AuctionSetup | null) =>
  renderHook(() => useBasicsForm({ initial, setup }), { wrapper });

beforeEach(() => {
  jest.clearAllMocks();
  routes = notedRoutes();
  client = newQueryClient(routes);
  jest.spyOn(toast, 'error').mockImplementation(() => '');
});

afterEach(() => jest.restoreAllMocks());

describe('the Basics form of a new auction', () => {
  test('says at its fields what is missing, and creates nothing', async () => {
    const { result } = formOf(initialWizardState.basics, null);

    let saved = true;
    await act(async () => {
      saved = await result.current.save();
    });

    expect(saved).toBe(false);
    expect(result.current.errors.title).toBe('Title is required.');
    expect(create).not.toHaveBeenCalled();
  });

  test('creates the auction with its first save, and its setup goes on at the next screen', async () => {
    create.mockResolvedValue({ id: 'a9', etag: '"1"' });
    const { result } = formOf(COMPLETE, null);

    let saved = true;
    await act(async () => {
      saved = await result.current.save();
    });

    expect(create).toHaveBeenCalledWith(expect.anything(), auctionCreationOf(COMPLETE));
    expect(mockRouter.replace).toHaveBeenCalledWith('/admin/auctions/a9/edit?step=2');
    // The new auction's own page takes over: this wizard opens no next screen itself.
    expect(saved).toBe(false);
  });

  test('a typed value clears what was said, and counts as not saved', () => {
    const { result } = formOf(initialWizardState.basics, null);
    expect(result.current.unsaved).toBe(false);

    act(() => result.current.patch({ title: 'Vintage watch' }));

    expect(result.current.basics.title).toBe('Vintage watch');
    expect(result.current.unsaved).toBe(true);
  });

  test('what the screen fills in by itself is nothing the person has to save or discard', async () => {
    create.mockResolvedValue({ id: 'a9', etag: '"1"' });
    const { result } = formOf({ ...COMPLETE, auctioneers: [] }, null);

    // The signed-in user, named as the first auctioneer when the screen opens.
    act(() => result.current.prefill({ auctioneers: [KIRAN] }));

    expect(result.current.basics.auctioneers).toEqual([KIRAN]);
    expect(result.current.unsaved).toBe(false);
    // It is sent with the creation all the same.
    await act(async () => {
      await result.current.save();
    });
    expect(create).toHaveBeenCalledWith(expect.anything(), auctionCreationOf(COMPLETE));
  });

  test('is created once, however often the save is asked for before its page opens', async () => {
    create.mockResolvedValue({ id: 'a9', etag: '"1"' });
    const { result } = formOf(COMPLETE, null);

    await act(async () => {
      await result.current.save();
    });
    await act(async () => {
      await result.current.save();
    });

    expect(create).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).toHaveBeenCalledTimes(1);
  });

  test('a creation refused for a missing permission is handed to the app, which says so', async () => {
    create.mockRejectedValue(refused(403, 'authorization-denied-exception', 'Access denied'));
    const { result } = formOf(COMPLETE, null);

    await act(async () => {
      await result.current.save();
    });

    expect(routes.accessDenied).toHaveBeenCalledTimes(1);
    expect(toast.error).not.toHaveBeenCalled();
  });

  test('a refusal about a field is said at the field, in the platform’s sentence', async () => {
    // As the backend refuses a title another auction has: the field is named in the sentence only.
    create.mockRejectedValue(refused(409, 'conflict', 'An auction with this title already exists'));
    const { result } = formOf(COMPLETE, null);

    let saved = true;
    await act(async () => {
      saved = await result.current.save();
    });

    expect(saved).toBe(false);
    expect(result.current.errors.title).toBe('An auction with this title already exists');
    expect(result.current.errors.general).toBeUndefined();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });
});

describe('the Basics form of a saved auction', () => {
  test('sends nothing when nothing was changed, and lets the wizard go on', async () => {
    const { result } = formOf(COMPLETE, SETUP);

    let saved = false;
    await act(async () => {
      saved = await result.current.save();
    });

    expect(saved).toBe(true);
    expect(update).not.toHaveBeenCalled();
  });

  test('sends only what was changed, with the wizard’s version', async () => {
    update.mockResolvedValue({ etag: '"8"' });
    const { result } = formOf(COMPLETE, SETUP);
    act(() => result.current.patch({ title: 'Vintage watch, boxed' }));

    let saved = false;
    await act(async () => {
      saved = await result.current.save();
    });

    expect(saved).toBe(true);
    expect(update).toHaveBeenCalledWith(
      expect.anything(),
      'a1',
      { title: 'Vintage watch, boxed' },
      '"7"',
    );
    expect(result.current.unsaved).toBe(false);
  });

  test('a saved description cannot be emptied: said at the field, nothing sent', async () => {
    const { result } = formOf(COMPLETE, SETUP);
    act(() => result.current.patch({ description: '' }));

    let saved = true;
    await act(async () => {
      saved = await result.current.save();
    });

    expect(saved).toBe(false);
    expect(result.current.errors.description).toMatch(/not removed once it is saved/);
    expect(update).not.toHaveBeenCalled();
  });

  test('a legacy unit is named, so the screen can say that it is kept', () => {
    const { result } = renderHook(
      () =>
        useBasicsForm({
          initial: COMPLETE,
          setup: SETUP,
          unit: { rawType: 'MULTI_UNIT', supported: false },
        }),
      { wrapper },
    );

    expect(result.current.unitNotice).toBe('multi unit');
  });
});

describe('the reserve price of a saved auction, which is a write of its own', () => {
  const WITH_RESERVE: BasicsState = { ...COMPLETE, reserveEnabled: true, reserveAmount: '12000' };

  test('a reserve that could not be saved is still unsaved, and the next save sends it again', async () => {
    update.mockResolvedValue({ etag: '"8"' });
    reserveSave.mockRejectedValueOnce(new Error('The reserve could not be read'));
    reserveSave.mockResolvedValue(undefined);
    const { result } = formOf(WITH_RESERVE, SETUP);
    act(() => result.current.patch({ openingPrice: '11000' }));

    let saved = true;
    await act(async () => {
      saved = await result.current.save();
    });

    // The opening price is through; the reserve, a margin on it, is not.
    expect(saved).toBe(false);
    expect(result.current.unsaved).toBe(true);

    await act(async () => {
      saved = await result.current.save();
    });

    expect(saved).toBe(true);
    expect(reserveSave).toHaveBeenCalledTimes(2);
    expect(update).toHaveBeenCalledTimes(1);
    expect(result.current.unsaved).toBe(false);
  });
});

describe('a saved auction read again while the person has typed (a reload that keeps what was typed)', () => {
  test('the fields nobody touched take what was read; what was typed stays, and only that is sent', async () => {
    update.mockResolvedValue({ etag: '"9"' });
    const asha = { ...KIRAN, username: 'asha.rao', firstName: 'Asha', lastName: 'Rao' };
    const { result, rerender } = renderHook(
      ({ initial }: { initial: BasicsState }) => useBasicsForm({ initial, setup: SETUP }),
      { wrapper, initialProps: { initial: COMPLETE } },
    );
    act(() => result.current.patch({ title: 'Vintage watch, boxed' }));

    // A colleague named a second auctioneer meanwhile.
    rerender({ initial: { ...COMPLETE, auctioneers: [KIRAN, asha] } });

    expect(result.current.basics.title).toBe('Vintage watch, boxed');
    expect(result.current.basics.auctioneers).toEqual([KIRAN, asha]);
    expect(result.current.unsaved).toBe(true);

    await act(async () => {
      await result.current.save();
    });

    expect(update).toHaveBeenCalledWith(
      expect.anything(),
      'a1',
      { title: 'Vintage watch, boxed' },
      '"7"',
    );
  });
});
