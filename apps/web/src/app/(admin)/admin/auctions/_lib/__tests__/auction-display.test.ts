import { auctionTitle, shortWordOf } from '../auction-display';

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
