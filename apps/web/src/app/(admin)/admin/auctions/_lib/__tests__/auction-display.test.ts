import type { AuctionStatus, AuctionStatusName } from '@oxneer/api';

import { auctionTitle, permittedActions, shortWordOf } from '../auction-display';

/** The status as the backend sends it: an object, with the name as the key of its type. */
function auctionIn(name: AuctionStatusName) {
  return { status: { type: { [name]: name } } as unknown as AuctionStatus };
}

describe('permittedActions', () => {
  it('allows edit and delete only before publishing', () => {
    expect(permittedActions(auctionIn('DRAFT'))).toMatchObject({
      edit: true,
      schedule: true,
      publish: false,
      cancel: false,
      delete: true,
    });
    expect(permittedActions(auctionIn('SCHEDULED'))).toMatchObject({
      edit: true,
      schedule: false,
      publish: true,
      delete: true,
    });
  });

  it('allows only cancel once published, and nothing after that', () => {
    expect(permittedActions(auctionIn('PUBLISHED'))).toEqual({
      edit: false,
      schedule: false,
      publish: false,
      cancel: true,
      delete: false,
    });
    expect(Object.values(permittedActions(auctionIn('LIVE')))).not.toContain(true);
    expect(Object.values(permittedActions(auctionIn('AWARDED')))).not.toContain(true);
  });
});

describe('auctionTitle', () => {
  it('is the title, or a word for an auction that has none yet', () => {
    expect(auctionTitle({ title: '  Vintage watch ' })).toBe('Vintage watch');
    expect(auctionTitle({ title: '' })).toBe('Untitled auction');
    expect(auctionTitle({})).toBe('Untitled auction');
  });
});

describe('shortWordOf', () => {
  it('is one word for the access and the direction, whose labels are sentences', () => {
    expect(shortWordOf({ PUBLIC: 'Public - Any registered user can view and participate' })).toBe(
      'Public',
    );
    expect(
      shortWordOf({
        PRIVATE: 'Private - Only registered users the auctioneer invites can view and participate',
      }),
    ).toBe('Private');
    expect(shortWordOf({ FORWARD: 'Forward/Ascending Price - Sell side' })).toBe('Forward');
    expect(shortWordOf({ REVERSE: 'Reverse/Descending Price - Buy side' })).toBe('Reverse');
  });

  it('is the backend’s label for a value the screen does not know yet', () => {
    expect(shortWordOf({ INVITE_ONLY: 'By invitation' })).toBe('By invitation');
  });
});
