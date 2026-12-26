/** @jest-environment node */
import { ApiProblem, type Auction } from '@oxneer/api';

import {
  cancelRefusalOf,
  cancelWarningOf,
  deleteRefusalOf,
  reasonOf,
  reasonProblemOf,
} from '../end-auction';

function problem(status: number, code: string, detail: string, violations?: object[]): ApiProblem {
  return new ApiProblem({
    status,
    code,
    title: 'Refused',
    detail,
    violations,
  } as ConstructorParameters<typeof ApiProblem>[0]);
}

function auctionThatIs(status: string, mechanism = 'OPEN'): Pick<Auction, 'status' | 'protocol'> {
  return {
    status: { type: { [status]: status } },
    protocol: { mechanism: { [mechanism]: mechanism } },
  } as unknown as Pick<Auction, 'status' | 'protocol'>;
}

describe('the reason of a cancellation', () => {
  it('is what was typed, without the space around it', () => {
    expect(reasonOf('  The item was sold elsewhere \n')).toBe('The item was sold elsewhere');
  });

  it('has 5 to 255 characters, counted without the space around it', () => {
    expect(reasonProblemOf('Sold')).toBe('A reason has 5 to 255 characters.');
    // The backend counts the spaces and would take this: the people emailed would read "ab".
    expect(reasonProblemOf('  ab  ')).toBe('A reason has 5 to 255 characters.');
    expect(reasonProblemOf('x'.repeat(256))).toBe('A reason has 5 to 255 characters.');
    expect(reasonProblemOf('Sold.')).toBeNull();
    expect(reasonProblemOf('x'.repeat(255))).toBeNull();
  });

  it('is asked for while nothing is typed', () => {
    expect(reasonProblemOf('   ')).toBe('Give a reason.');
  });
});

describe('cancelWarningOf', () => {
  it('warns of nothing more before the start', () => {
    expect(cancelWarningOf(auctionThatIs('PUBLISHED'))).toBeNull();
  });

  it('says of a live auction that its offers stay and nobody wins', () => {
    expect(cancelWarningOf(auctionThatIs('LIVE'))).toBe(
      'This auction is live. The offers made so far stay as a record, and nobody wins.',
    );
  });

  it('says of a live sealed auction that its offers are never opened', () => {
    expect(cancelWarningOf(auctionThatIs('LIVE', 'SEALED'))).toBe(
      'This auction is live. The sealed offers made so far are never opened, and nobody wins.',
    );
  });
});

describe('cancelRefusalOf', () => {
  it('puts a refused reason at its field, in the backend’s sentence', () => {
    const refused = problem(
      400,
      'method-argument-not-valid-exception',
      'Request validation failed',
      [{ field: 'reason', message: 'A reason has 5 to 255 characters' }],
    );

    expect(cancelRefusalOf(refused)).toEqual({
      kind: 'reason',
      text: 'A reason has 5 to 255 characters',
    });
  });

  it.each([
    ['auction-already-cancelled', 'Auction is already cancelled'],
    [
      'auction-cancel-not-allowed',
      'Only Published or Live Auctions can be cancelled, currently it is Closed',
    ],
    ['auction-not-found', 'Auction not found'],
  ])('%s: there is nothing to cancel any more, in the backend’s sentence', (code, detail) => {
    expect(
      cancelRefusalOf(problem(code === 'auction-not-found' ? 404 : 409, code, detail)),
    ).toEqual({ kind: 'over', text: detail });
  });

  it.each(['optimistic-locking-failure-exception', 'concurrency-failure-exception'])(
    '%s: the auction changed at the same moment, so the person decides again',
    (code) => {
      expect(cancelRefusalOf(problem(409, code, 'Technical words'))).toEqual({
        kind: 'changed',
        text: 'The auction changed at the same moment: an offer, its close or a participant’s step. It was read again. Check its status, then cancel it again if you still want to.',
      });
    },
  );

  it('says anything else as the backend says it', () => {
    expect(cancelRefusalOf(problem(500, 'internal-server-error', 'Something broke'))).toEqual({
      kind: 'said',
      text: 'Something broke',
    });
    expect(cancelRefusalOf(new Error('no connection'))).toEqual({
      kind: 'said',
      text: 'Something went wrong. Try again.',
    });
  });

  it('leaves to the app what the app says itself', () => {
    expect(
      cancelRefusalOf(problem(403, 'authorization-denied-exception', 'Access denied')),
    ).toBeNull();
    expect(cancelRefusalOf(problem(401, 'unauthorized', 'Signed in elsewhere'))).toBeNull();
  });
});

describe('deleteRefusalOf', () => {
  it.each([
    ['auction-setup-frozen', 409, 'Auction update not allowed at this stage'],
    ['auction-not-found', 404, 'Auction not found'],
  ])('%s: there is nothing to delete any more', (code, status, detail) => {
    expect(deleteRefusalOf(problem(status, code, detail))).toEqual({ kind: 'over', text: detail });
  });

  it('says anything else as the backend says it, and leaves the app’s own to the app', () => {
    expect(deleteRefusalOf(problem(500, 'internal-server-error', 'Something broke'))).toEqual({
      kind: 'said',
      text: 'Something broke',
    });
    expect(
      deleteRefusalOf(problem(403, 'authorization-denied-exception', 'Access denied')),
    ).toBeNull();
  });
});
