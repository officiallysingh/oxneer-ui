import type { AuctionStatus, AuctionStatusName } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import {
  AUCTION_STATUSES,
  causeInWords,
  FINAL_STATUSES,
  isFinalStatus,
  statusDetailsOf,
  statusLabelOf,
  statusNameOf,
} from '../status';

interface WithStatus {
  status: AuctionStatus;
}

/** The status of the auction a recorded answer holds. */
function statusIn(file: string): AuctionStatus {
  return (recordedAnswer(file).body as WithStatus).status;
}

/** The status of the first auction in that status in the recorded list of all auctions. */
function statusInList(name: AuctionStatusName): AuctionStatus {
  const list = recordedAnswer('151-auctions-list-all.json').body as { content: WithStatus[] };
  const found = list.content.find((auction) => statusNameOf(auction.status) === name);
  if (!found) throw new Error(`The recorded list has no ${name} auction`);
  return found.status;
}

describe('the ten statuses', () => {
  test('are the ones the backend documents, and no other', () => {
    expect([...AUCTION_STATUSES].sort()).toEqual(
      [
        'AWARDED',
        'CANCELLED',
        'CLOSED',
        'DRAFT',
        'FAILED',
        'LIVE',
        'PUBLISHED',
        'SCHEDULED',
        'SETTLED',
        'UNFULFILLED',
      ].sort(),
    );
  });

  test('every final status is one of them', () => {
    for (const status of FINAL_STATUSES) expect(AUCTION_STATUSES).toContain(status);
  });
});

describe('isFinalStatus', () => {
  test.each(['SETTLED', 'CANCELLED', 'FAILED', 'UNFULFILLED'] as const)(
    '%s never changes again',
    (status) => {
      expect(isFinalStatus(status)).toBe(true);
    },
  );

  test.each(['DRAFT', 'SCHEDULED', 'PUBLISHED', 'LIVE', 'CLOSED', 'AWARDED'] as const)(
    '%s can still move',
    (status) => {
      expect(isFinalStatus(status)).toBe(false);
    },
  );
});

describe('the name and the label of a status', () => {
  test('are read from the one entry of its type', () => {
    const live = statusIn('066-auction-LIVE.json');

    expect(statusNameOf(live)).toBe('LIVE');
    expect(statusLabelOf(live)).toBe('Live');
  });
});

describe('statusDetailsOf, as the auctioneer reads it', () => {
  test.each([
    ['DRAFT', statusInList('DRAFT')],
    ['SCHEDULED', statusIn('031-auction-scheduled-expanded.json')],
    ['PUBLISHED', statusIn('063-auction-PUBLISHED.json')],
    ['LIVE', statusIn('066-auction-LIVE.json')],
  ] as const)('%s carries nothing of its own', (name, status) => {
    expect(statusDetailsOf(status)).toEqual({ status: name });
  });

  test('CLOSED says until when the award can be decided, and what happens after', () => {
    expect(statusDetailsOf(statusIn('132-final-CLOSED.json'))).toEqual({
      status: 'CLOSED',
      confirmationDueAt: '2026-12-24T14:22:56.487+05:30',
      onLapse: 'FAIL',
    });
  });

  test('AWARDED and SETTLED name no winner to the auctioneer: the result does', () => {
    expect(statusDetailsOf(statusIn('093-final-AWARDED.json'))).toEqual({
      status: 'AWARDED',
      winnerParticipantId: null,
    });
    expect(statusDetailsOf(statusIn('159-final-SETTLED.json'))).toEqual({
      status: 'SETTLED',
      winnerParticipantId: null,
    });
  });

  test('CANCELLED says why, and the text participants are told', () => {
    expect(statusDetailsOf(statusInList('CANCELLED'))).toEqual({
      status: 'CANCELLED',
      cause: 'MANUAL',
      reason: 'Seeded as cancelled',
    });
  });

  test('FAILED says why', () => {
    expect(statusDetailsOf(statusIn('079-auction-FAILED.json'))).toEqual({
      status: 'FAILED',
      cause: 'NO_OFFERS',
      reason: null,
    });
  });

  test('UNFULFILLED names the step the winner missed', () => {
    expect(statusDetailsOf(statusIn('137-final-UNFULFILLED.json'))).toEqual({
      status: 'UNFULFILLED',
      stepId: '6b2ccf41ee2aae071686eec6',
    });
  });
});

describe('statusDetailsOf, as a participant and a visitor read it', () => {
  test('the winner reads their own participant id on AWARDED and SETTLED', () => {
    expect(statusDetailsOf(statusIn('095-visible-winner-AWARDED.json'))).toEqual({
      status: 'AWARDED',
      winnerParticipantId: '6b2cceeeee2aae071686ed80',
    });
    expect(statusDetailsOf(statusIn('161-visible-winner-SETTLED.json'))).toEqual({
      status: 'SETTLED',
      winnerParticipantId: '6b2ccf7fee2aae071686ef96',
    });
  });

  test('another participant reads no winner', () => {
    expect(statusDetailsOf(statusIn('096-visible-loser-AWARDED.json'))).toEqual({
      status: 'AWARDED',
      winnerParticipantId: null,
    });
  });

  test('a participant reads nothing of CLOSED', () => {
    expect(statusDetailsOf(statusIn('134-visible-winner-CLOSED.json'))).toEqual({
      status: 'CLOSED',
      confirmationDueAt: null,
      onLapse: null,
    });
  });

  test('a participant reads the cause of a failure', () => {
    expect(statusDetailsOf(statusIn('080-visible-participant-FAILED.json'))).toEqual({
      status: 'FAILED',
      cause: 'NO_OFFERS',
      reason: null,
    });
  });

  test('only the participant who missed the step reads which one', () => {
    expect(statusDetailsOf(statusIn('139-visible-winner-UNFULFILLED.json'))).toEqual({
      status: 'UNFULFILLED',
      stepId: '6b2ccf41ee2aae071686eec6',
    });
    expect(statusDetailsOf(statusIn('140-visible-loser-UNFULFILLED.json'))).toEqual({
      status: 'UNFULFILLED',
      stepId: null,
    });
  });

  test('a visitor reads no details at all', () => {
    expect(statusDetailsOf(statusIn('068-visible-anonymous-LIVE.json'))).toEqual({
      status: 'LIVE',
    });
  });
});

describe('what the backend may send that this version does not know', () => {
  const changedAt = '2026-12-24T13:00:00+05:30';

  test('a new cause is read as no cause, never as one of the known', () => {
    const status: AuctionStatus = {
      type: { FAILED: 'Failed' },
      changedAt,
      details: { cause: 'SOMETHING_NEW' },
    };

    expect(statusDetailsOf(status)).toEqual({ status: 'FAILED', cause: null, reason: null });
  });

  test('a cancellation cause is not taken for a failure’s', () => {
    const status: AuctionStatus = {
      type: { FAILED: 'Failed' },
      changedAt,
      details: { cause: 'MANUAL' },
    };

    expect(statusDetailsOf(status)).toMatchObject({ cause: null });
  });

  test('details sent as null are read as none', () => {
    const status: AuctionStatus = { type: { CANCELLED: 'Cancelled' }, changedAt, details: null };

    expect(statusDetailsOf(status)).toEqual({ status: 'CANCELLED', cause: null, reason: null });
  });

  test('the reason of a rejected award is kept beside its cause', () => {
    const status: AuctionStatus = {
      type: { FAILED: 'Failed' },
      changedAt,
      details: { cause: 'AWARD_REJECTED', reason: 'The offer was below our floor' },
    };

    expect(statusDetailsOf(status)).toEqual({
      status: 'FAILED',
      cause: 'AWARD_REJECTED',
      reason: 'The offer was below our floor',
    });
  });
});

describe('causeInWords', () => {
  test('says why a recorded auction failed', () => {
    expect(causeInWords(statusDetailsOf(statusIn('079-auction-FAILED.json')))).toBe(
      'No offers were made',
    );
  });

  test('says who cancelled a recorded auction', () => {
    expect(causeInWords(statusDetailsOf(statusInList('CANCELLED')))).toBe(
      'Cancelled by the auctioneer',
    );
  });

  test.each([
    ['CANCELLED', 'PARTICIPATION_REQUIREMENT_NOT_MET', 'Cancelled: too few participants'],
    ['CANCELLED', 'NOT_STARTED', 'Cancelled: it never started'],
    ['FAILED', 'RESERVE_NOT_MET', 'The reserve price was not met'],
    ['FAILED', 'NO_SECOND_OFFER', 'There was no second offer to take the price from'],
    ['FAILED', 'AWARD_REJECTED', 'The award was rejected'],
    ['FAILED', 'CONFIRMATION_LAPSED', 'The award was not confirmed in time'],
  ] as const)('%s by %s: %s', (name, cause, words) => {
    const status = {
      type: { [name]: name },
      changedAt: '2026-12-24T13:00:00+05:30',
      details: { cause },
    } as unknown as AuctionStatus;

    expect(causeInWords(statusDetailsOf(status))).toBe(words);
  });

  test('is silent where the viewer is not told the cause', () => {
    const cancelledForAParticipant: AuctionStatus = {
      type: { CANCELLED: 'Cancelled' },
      changedAt: '2026-12-24T13:00:00+05:30',
      details: { reason: 'The seller withdrew the lot' },
    };

    expect(causeInWords(statusDetailsOf(cancelledForAParticipant))).toBeNull();
  });

  test('is silent for a status that has no cause', () => {
    expect(causeInWords(statusDetailsOf(statusIn('066-auction-LIVE.json')))).toBeNull();
  });
});
