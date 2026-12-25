import { toast } from '@oxneer/ui';
import { act, renderHook } from '@testing-library/react';

import type { AuctionSetup } from '../useAuctionSetup';
import { useWizardFrame } from '../useWizardFrame';

const mockRouter = { push: jest.fn(), replace: jest.fn() };
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));

let mockSetup: Partial<AuctionSetup> | null = null;
jest.mock('../../_context/AuctionSetupContext', () => ({
  useAuctionSetupIfCreated: () => mockSetup,
}));

const SAVED = { auctionId: 'a1', frozen: false, filesChanging: false };
const frame = (initialStep = 1) => renderHook(() => useWizardFrame({ initialStep }));

beforeEach(() => {
  jest.clearAllMocks();
  mockSetup = SAVED;
  jest.spyOn(toast, 'error').mockImplementation(() => '');
  jest.spyOn(toast, 'info').mockImplementation(() => '');
});

afterEach(() => jest.restoreAllMocks());

describe('"Save & continue"', () => {
  test('asks the open screen to save itself, and goes on once it has', async () => {
    const save = jest.fn().mockResolvedValue(true);
    const { result } = frame(3);
    act(() => result.current.registerScreen(3, { save }));

    await act(() => result.current.goNext());

    expect(save).toHaveBeenCalledTimes(1);
    expect(result.current.step).toBe(4);
    expect(result.current.savedAt).toBeInstanceOf(Date);
  });

  test('stays on the screen when it could not be saved', async () => {
    const { result } = frame(3);
    act(() => result.current.registerScreen(3, { save: jest.fn().mockResolvedValue(false) }));

    await act(() => result.current.goNext());

    expect(result.current.step).toBe(3);
    expect(result.current.savedAt).toBeNull();
  });

  test('says that it is saving while the screen saves', async () => {
    let finish: (saved: boolean) => void = () => {};
    const save = () => new Promise<boolean>((resolve) => (finish = resolve));
    const { result } = frame(2);
    act(() => result.current.registerScreen(2, { save }));

    let going: Promise<void> = Promise.resolve();
    act(() => {
      going = result.current.goNext();
    });
    expect(result.current.busy).toBe('step');
    await act(async () => {
      finish(true);
      await going;
    });

    expect(result.current.busy).toBeNull();
  });

  test('saves nothing of a frozen setup: it only opens the next screen', async () => {
    mockSetup = { ...SAVED, frozen: true };
    const save = jest.fn();
    const { result } = frame(2);
    act(() => result.current.registerScreen(2, { save }));

    await act(() => result.current.goNext());

    expect(save).not.toHaveBeenCalled();
    expect(result.current.step).toBe(3);
    expect(result.current.locked).toBe(true);
  });
});

describe('the way to another screen', () => {
  test('opens any screen of a saved auction', () => {
    const { result } = frame(1);

    act(() => result.current.goToStep(5));

    expect(result.current.step).toBe(5);
  });

  test('opens nothing past Basics of an auction that is not created yet, and says why', () => {
    mockSetup = null;
    const { result } = frame(1);

    act(() => result.current.goToStep(2));

    expect(result.current.step).toBe(1);
    expect(toast.error).toHaveBeenCalledWith('Finish Basics and unit before opening this step.');
  });

  test('waits while a file of the auction is on its way', () => {
    mockSetup = { ...SAVED, filesChanging: true };
    const { result } = frame(1);

    act(() => result.current.goToStep(2));

    expect(result.current.step).toBe(1);
    expect(toast.info).toHaveBeenCalledWith('Wait until the files are uploaded or deleted.');
    expect(result.current.busy).toBe('files');
  });

  test('leads back to the list, and after the invitations to the auction’s view', () => {
    const { result } = frame(7);

    act(() => result.current.exit());
    expect(mockRouter.push).toHaveBeenLastCalledWith('/admin/auctions');
    act(() => result.current.finish());
    expect(mockRouter.push).toHaveBeenLastCalledWith('/admin/auctions/a1/view');
  });
});

describe('what is not saved', () => {
  test('is what the screens say they hold', () => {
    const { result } = frame(1);
    expect(result.current.hasUnsavedChanges).toBe(false);

    act(() => result.current.setScreenUnsaved(3, true));
    expect(result.current.hasUnsavedChanges).toBe(true);
    expect([...result.current.unsavedSteps]).toEqual([3]);

    act(() => result.current.setScreenUnsaved(3, false));
    expect(result.current.hasUnsavedChanges).toBe(false);
  });

  test('is nothing once the setup is frozen', () => {
    mockSetup = { ...SAVED, frozen: true };
    const { result } = frame(1);

    act(() => result.current.setScreenUnsaved(3, true));

    expect(result.current.hasUnsavedChanges).toBe(false);
    expect(result.current.unsavedSteps.size).toBe(0);
  });
});

describe('something edited in an editor of its own, in a row of the screen', () => {
  test('the screen is not left while the editor is open: what was typed in it would be gone', () => {
    const { result } = frame(2);
    let close: () => void = () => {};
    act(() => {
      close = result.current.holdEditorOpen();
    });

    act(() => result.current.goToStep(3));
    act(() => result.current.goBack());

    expect(result.current.step).toBe(2);
    expect(toast.info).toHaveBeenCalledWith('Save or cancel what you are editing first.');

    act(() => close());
    act(() => result.current.goToStep(3));
    expect(result.current.step).toBe(3);
  });

  test('"Save & continue" does not save and go on past an open editor', async () => {
    const save = jest.fn().mockResolvedValue(true);
    const { result } = frame(2);
    act(() => result.current.registerScreen(2, { save }));
    act(() => {
      result.current.holdEditorOpen();
    });

    await act(() => result.current.goNext());

    expect(result.current.step).toBe(2);
    expect(toast.info).toHaveBeenCalledWith('Save or cancel what you are editing first.');
  });

  test('counts as not saved, also on a published auction, where a saved rule can still be edited', () => {
    mockSetup = { ...SAVED, frozen: true };
    const { result } = frame(2);
    expect(result.current.hasUnsavedChanges).toBe(false);

    let close: () => void = () => {};
    act(() => {
      close = result.current.holdEditorOpen();
    });
    expect(result.current.hasUnsavedChanges).toBe(true);

    act(() => close());
    expect(result.current.hasUnsavedChanges).toBe(false);
  });
});
