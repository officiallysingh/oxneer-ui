import { renderHook } from '@testing-library/react';

import type { AuctionSetup } from '../useAuctionSetup';
import { useSavedLine } from '../useSavedLine';

const READ = {
  summary: {},
  summaryFailed: false,
  readingAgain: false,
  savedLines: new Map([['p1', 'A tie is broken at random']]),
} as unknown as AuctionSetup;

let mockSetup: AuctionSetup | null = READ;
jest.mock('../../_context', () => ({ useAuctionSetupIfCreated: () => mockSetup }));

const lineOf = (id: string | null) => renderHook(() => useSavedLine(id)).result.current;

beforeEach(() => {
  mockSetup = READ;
});

describe('the line of a saved rule or step', () => {
  test('is the summary’s sentence under its id', () => {
    expect(lineOf('p1')).toEqual({ line: 'A tie is broken at random', isBeingRead: false });
  });

  test('is on its way while the summary is read for the first time', () => {
    mockSetup = { ...READ, summary: undefined };

    expect(lineOf('p1')).toEqual({ line: null, isBeingRead: true });
  });

  test('waits after a save until the setup is read again: never the words of what the rule was', () => {
    mockSetup = { ...READ, readingAgain: true };

    expect(lineOf('p1')).toEqual({ line: null, isBeingRead: true });
  });

  test('is none where the summary could not be read, and nothing is waited for', () => {
    mockSetup = { ...READ, summaryFailed: true, readingAgain: true };

    expect(lineOf('p1')).toEqual({ line: null, isBeingRead: false });
  });

  test('is none for a rule the summary does not name, for no rule, and before the auction is created', () => {
    expect(lineOf('p2')).toEqual({ line: null, isBeingRead: false });
    expect(lineOf(null)).toEqual({ line: null, isBeingRead: false });
    mockSetup = null;
    expect(lineOf('p1')).toEqual({ line: null, isBeingRead: false });
  });
});
