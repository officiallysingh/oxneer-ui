import { outExplainedInWords, outInWords } from '../out-words';

describe('an invitation or participation that is over', () => {
  test('a revoke is final: nothing is offered', () => {
    expect(outInWords('REVOKED')).toEqual({
      title: 'Your participation in this auction was revoked',
      whatNow: null,
    });
  });

  test('after a decline or a cancel the auctioneer can invite again', () => {
    const askAgain = 'To take part after all, ask the auctioneer to invite you again.';

    expect(outInWords('DECLINED')).toEqual({
      title: 'You declined the invitation to this auction',
      whatNow: askAgain,
    });
    expect(outInWords('CANCELLED')).toEqual({
      title: 'Your invitation to this auction was cancelled',
      whatNow: askAgain,
    });
  });

  test('after an expiry nobody is sent to ask for an invitation that can’t be sent', () => {
    expect(outInWords('EXPIRED')).toEqual({
      title: 'Your invitation to this auction has expired',
      whatNow: 'Invitations to this auction are no longer sent.',
    });
  });
});

describe('what is said under it', () => {
  test('the auctioneer’s reason is said as theirs', () => {
    expect(outExplainedInWords('REVOKED', 'late documents')).toEqual({
      text: 'The auctioneer’s reason: late documents',
      isTheirWords: true,
    });
  });

  test('a revoke without a reason still says who took the person out', () => {
    expect(outExplainedInWords('REVOKED', null)).toEqual({
      text: 'The auctioneer took you out of this auction.',
      isTheirWords: false,
    });
  });

  test('otherwise it is what the person can do', () => {
    expect(outExplainedInWords('DECLINED', null)).toEqual({
      text: 'To take part after all, ask the auctioneer to invite you again.',
      isTheirWords: false,
    });
  });
});
