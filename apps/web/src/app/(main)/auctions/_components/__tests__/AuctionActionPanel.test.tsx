import { act, fireEvent, render, screen, within } from '@testing-library/react';

import type { ViewerState } from '../../_lib/viewer-state';
import { AuctionActionPanel } from '../AuctionActionPanel';
import { at, auctionWith, NOW } from '../../_testing/auction-fixture';

const onJoin = jest.fn();
const onOpenSteps = jest.fn();

function show(state: ViewerState, auction = auctionWith(), isJoining = false) {
  return render(
    <AuctionActionPanel
      auction={auction}
      state={state}
      onJoin={onJoin}
      isJoining={isJoining}
      onOpenSteps={onOpenSteps}
    />,
  );
}

const panel = () => screen.getByRole('complementary', { name: 'Your part in this auction' });
const live = (part: Record<string, unknown> = {}) =>
  auctionWith({
    status: { type: { LIVE: 'Live' } },
    schedule: { startTime: at(-1), endTime: at(1) },
    closesAt: at(1),
    ...part,
  });

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  onJoin.mockReset();
  onOpenSteps.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('the panel of the auction page', () => {
  describe('where the auction is in time', () => {
    test('before the start: "Upcoming", a countdown to the start, and both times', () => {
      show({ kind: 'VISITOR' });

      expect(panel()).toHaveTextContent('Upcoming');
      expect(panel()).toHaveTextContent('Starts in');
      expect(screen.getByRole('timer')).toHaveTextContent('2h 0m');
      expect(document.querySelectorAll('[data-slot="date-time"]')).toHaveLength(2);
    });

    test('while it runs: "Live" and a countdown to the close as offers moved it', () => {
      show({ kind: 'LIVE' }, live({ closesAt: at(1.5) }));

      expect(panel()).toHaveTextContent('Live');
      expect(panel()).toHaveTextContent('Closes in');
      expect(screen.getByRole('timer')).toHaveTextContent('1h 30m');
    });

    test('the end it names is the close as offers moved it, not the one first scheduled', () => {
      show({ kind: 'LIVE' }, live({ closesAt: at(1.5) }));

      const [, ends] = document.querySelectorAll('[data-slot="date-time"]');
      expect(ends).toHaveAttribute('datetime', at(1.5));
    });

    test('before the start the end is the scheduled one', () => {
      show({ kind: 'VISITOR' }, auctionWith({ closesAt: null }));

      const [starts, ends] = document.querySelectorAll('[data-slot="date-time"]');
      expect(starts).toHaveAttribute('datetime', at(2));
      expect(ends).toHaveAttribute('datetime', at(3));
    });

    test('once it is over there is nothing to count down to', () => {
      const failed = auctionWith({
        status: { type: { FAILED: 'Failed' } },
        schedule: { startTime: at(-3), endTime: at(-2) },
        closesAt: at(-2),
      });

      show({ kind: 'ENDED' }, failed);

      expect(screen.queryByRole('timer')).not.toBeInTheDocument();
      expect(panel()).not.toHaveTextContent('Starts in');
      expect(panel()).not.toHaveTextContent('Closes in');
    });
  });

  describe('the price', () => {
    const price = () => document.querySelector('[data-slot="panel-price"]') as HTMLElement;
    const round = (part: Record<string, unknown>) => ({ status: { ACTIVE: 'Active' }, ...part });

    test('is the opening price in the auction’s own currency, named by its direction', () => {
      show({ kind: 'VISITOR' });

      expect(price()).toHaveTextContent('Opening bid');
      expect(price()).toHaveAttribute('data-kind', 'OPENING');
      expect(document.querySelector('[data-slot="money"]')).toHaveTextContent('₹10,000.00');
    });

    test('a buying auction in dollars has an opening ask in dollars', () => {
      const buying = auctionWith({
        direction: { REVERSE: 'Reverse/Descending Price - Buy side' },
        settings: { currency: 'USD', timeZone: 'UTC' },
      });

      show({ kind: 'VISITOR' }, buying);

      expect(price()).toHaveTextContent('Opening ask');
      expect(document.querySelector('[data-slot="money"]')).toHaveTextContent('$10,000.00');
    });

    test('while an open auction runs it is the standing bid, as the round has it', () => {
      show(
        { kind: 'ENTRY_CLOSED', closedAt: at(-1) },
        live({ round: round({ type: 'OPEN_ROUND', standingPrice: 10300 }) }),
      );

      expect(price()).toHaveTextContent('Standing bid');
      expect(price()).toHaveTextContent('₹10,300.00');
      expect(price()).not.toHaveTextContent('Opening');
      expect(price()).not.toHaveTextContent('10,000.00');
    });

    test('where the auctioneer buys it is the standing ask', () => {
      show(
        { kind: 'LIVE' },
        live({
          direction: { REVERSE: 'Reverse' },
          round: round({ type: 'OPEN_ROUND', standingPrice: 9700 }),
        }),
      );

      expect(price()).toHaveTextContent('Standing ask');
      expect(price()).toHaveTextContent('₹9,700.00');
    });

    test('a clock shows its price now, and what it moves to next and in how long', () => {
      const clock = {
        price: 9900,
        tick: 1,
        nextPrice: 9800,
        nextChangeAt: new Date(NOW + 8_000).toISOString(),
      };

      show(
        { kind: 'LIVE' },
        live({ round: round({ type: 'FIRST_ACCEPTANCE_ROUND', standingPrice: 9900, clock }) }),
      );

      expect(price()).toHaveTextContent('Price now');
      expect(price()).toHaveTextContent('₹9,900.00');
      const next = document.querySelector('[data-slot="panel-next-price"]');
      expect(next).toHaveTextContent('Moves to ₹9,800.00 in');
      expect(within(next as HTMLElement).getByRole('timer')).toHaveTextContent('08s');
    });

    test('a clock that moves no further names no next price', () => {
      show(
        { kind: 'LIVE' },
        live({
          round: round({
            type: 'FIRST_ACCEPTANCE_ROUND',
            standingPrice: 9000,
            clock: { price: 9000, tick: 10 },
          }),
        }),
      );

      expect(price()).toHaveTextContent('₹9,000.00');
      expect(document.querySelector('[data-slot="panel-next-price"]')).not.toBeInTheDocument();
    });

    test('a sealed auction that runs shows no price at all, and says why', () => {
      show({ kind: 'LIVE' }, live({ round: round({ type: 'SEALED_ROUND' }) }));

      expect(price()).toHaveAttribute('data-kind', 'SEALED');
      expect(price()).toHaveTextContent('Sealed bids');
      expect(price()).toHaveTextContent(
        'No price is shown: the bids are opened together at the close.',
      );
      expect(document.querySelector('[data-slot="money"]')).not.toBeInTheDocument();
    });
  });

  describe('a running auction that still takes entries', () => {
    const lateEntry = () => document.querySelector('[data-slot="late-entry"]');
    // It closes in an hour, and can be entered for half an hour more.
    const stillOpen = () => live({ entryClosesAt: at(0.5) });

    test('tells someone who may join until when, beside the button', () => {
      show({ kind: 'CAN_JOIN', announced: false }, stillOpen());

      expect(screen.getByRole('button', { name: 'Join auction' })).toBeEnabled();
      expect(lateEntry()).toHaveTextContent('You can still join until');
      expect(lateEntry()!.querySelector('[data-slot="date-time"]')).toHaveAttribute(
        'datetime',
        at(0.5),
      );
    });

    test('tells a visitor the same, beside "Sign in to join"', () => {
      show({ kind: 'VISITOR' }, stillOpen());

      expect(screen.getByRole('link', { name: 'Sign in to join' })).toBeInTheDocument();
      expect(lateEntry()).toHaveTextContent('You can still join until');
    });

    test('before the start no time presses: nothing is said', () => {
      show({ kind: 'CAN_JOIN', announced: false });
      expect(lateEntry()).not.toBeInTheDocument();
    });

    test('stops saying so at the instant the entry closes', () => {
      show({ kind: 'CAN_JOIN', announced: false }, live({ entryClosesAt: at(0.001) }));
      expect(lateEntry()).toBeInTheDocument();

      act(() => jest.advanceTimersByTime(5_000));

      expect(lateEntry()).not.toBeInTheDocument();
    });
  });

  describe('for a viewer whose clock is not the auction’s', () => {
    const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
    // Fourteen hours ahead of UTC: no device this runs on keeps that time.
    const elsewhere = (part: Record<string, unknown> = {}) =>
      auctionWith({ settings: { currency: 'INR', timeZone: 'Pacific/Kiritimati' }, ...part });
    const times = () => [...document.querySelectorAll('[data-slot="date-time"]')];

    test('the start and the end show the viewer’s time, and the auction’s beside it', () => {
      show({ kind: 'VISITOR' }, elsewhere());

      expect(times()).toHaveLength(2);
      for (const time of times()) {
        expect(time).toHaveTextContent('(your time)');
        expect(time).toHaveTextContent('(auction time)');
      }
    });

    test('so does the time the entry closed at', () => {
      show(
        { kind: 'ENTRY_CLOSED', closedAt: at(-1) },
        elsewhere({ status: { type: { LIVE: 'Live' } } }),
      );

      const closedAt = screen.getByText(/Its entry closed at/).querySelector('time');
      expect(closedAt).toHaveTextContent('(auction time)');
    });

    test('so does the time an invitation is to be accepted by', () => {
      show({ kind: 'INVITED', acceptBy: at(1) }, elsewhere());

      const acceptBy = screen.getByText(/Accept by/).querySelector('time');
      expect(acceptBy).toHaveTextContent('(auction time)');
    });

    test('so does the time a running auction can still be joined until', () => {
      show(
        { kind: 'CAN_JOIN', announced: false },
        elsewhere({
          status: { type: { LIVE: 'Live' } },
          schedule: { startTime: at(-1), endTime: at(1) },
          entryClosesAt: at(0.5),
        }),
      );

      expect(document.querySelector('[data-slot="late-entry"] time')).toHaveTextContent(
        '(auction time)',
      );
    });

    test('a viewer on the auction’s own clock reads each time once', () => {
      show(
        { kind: 'VISITOR' },
        auctionWith({ settings: { currency: 'INR', timeZone: DEVICE_ZONE } }),
      );

      for (const time of times()) expect(time).not.toHaveTextContent('(auction time)');
    });
  });

  describe('what the viewer can do', () => {
    test('says its state to whoever tests or styles it', () => {
      show({ kind: 'READY' });

      expect(panel()).toHaveAttribute('data-state', 'READY');
    });

    test('a visitor signs in, and comes back to this auction', () => {
      show({ kind: 'VISITOR' });

      expect(screen.getByRole('link', { name: 'Sign in to join' })).toHaveAttribute(
        'href',
        '/sign-in?callbackUrl=%2Fauctions%2Fa1',
      );
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    test('someone who may join has one button, which joins', () => {
      show({ kind: 'CAN_JOIN', announced: false });

      fireEvent.click(screen.getByRole('button', { name: 'Join auction' }));

      expect(onJoin).toHaveBeenCalledTimes(1);
      expect(panel()).not.toHaveTextContent('told you about');
    });

    test('someone told about it reads that, and joins the same way', () => {
      show({ kind: 'CAN_JOIN', announced: true });

      expect(panel()).toHaveTextContent('The auctioneer told you about this auction');
      expect(screen.getByRole('button', { name: 'Join auction' })).toBeEnabled();
    });

    test('while the join is on its way the button says so and cannot be pressed again', () => {
      show({ kind: 'CAN_JOIN', announced: false }, auctionWith(), true);

      const button = screen.getByRole('button', { name: 'Joining…' });
      fireEvent.click(button);

      expect(button).toBeDisabled();
      expect(onJoin).not.toHaveBeenCalled();
    });

    test('someone invited reads by when to accept, and is not offered to join', () => {
      show({ kind: 'INVITED', acceptBy: at(1) });

      expect(panel()).toHaveTextContent('You are invited to this auction');
      expect(panel()).toHaveTextContent('Accept by');
      expect(panel()).toHaveTextContent('with the code from the invitation email');
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    test('an invitation that names no expiry says how to accept without a time', () => {
      show({ kind: 'INVITED', acceptBy: null });

      expect(panel()).toHaveTextContent('Accept with the code from the invitation email.');
      expect(panel()).not.toHaveTextContent('Accept by');
    });

    test('someone with steps open is told they take part, and opens the steps', () => {
      show({ kind: 'STEPS_OPEN' });

      expect(panel()).toHaveTextContent('You take part in this auction');
      expect(panel()).toHaveTextContent('Complete the steps to make bids.');
      fireEvent.click(screen.getByRole('button', { name: 'Complete the steps' }));

      expect(onOpenSteps).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('button', { name: 'Join auction' })).not.toBeInTheDocument();
    });

    test('someone ready is ready to bid, or to ask where the auctioneer buys', () => {
      const selling = show({ kind: 'READY' });
      expect(panel()).toHaveTextContent('Ready to bid');
      selling.unmount();

      show({ kind: 'READY' }, auctionWith({ direction: { REVERSE: 'Reverse' } }));
      expect(panel()).toHaveTextContent('Ready to ask');
      expect(panel()).toHaveTextContent('You can ask once the auction starts.');
    });

    test('someone in a live auction reads that they can bid', () => {
      show({ kind: 'LIVE' }, live());

      expect(panel()).toHaveTextContent('The auction is live');
      expect(panel()).toHaveTextContent('you can bid');
    });

    test('after the entry closed it says so with the time, and offers nothing', () => {
      show({ kind: 'ENTRY_CLOSED', closedAt: at(-1) }, live());

      expect(panel()).toHaveTextContent('This auction can no longer be entered');
      expect(panel()).toHaveTextContent('Its entry closed at');
      expect(document.querySelectorAll('[data-slot="date-time"]')).toHaveLength(3);
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
      expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });

    test('a closed auction waits for its result', () => {
      show({ kind: 'RESULT_AWAITED' }, auctionWith({ status: { type: { CLOSED: 'Closed' } } }));

      expect(panel()).toHaveTextContent('The auction has closed');
      expect(panel()).toHaveTextContent('The result is being confirmed.');
    });

    test('the winner of an ended auction reads that they won; everyone else that it has ended', () => {
      const awarded = auctionWith({ status: { type: { AWARDED: 'Awarded' } } });
      const won = show({ kind: 'ENDED_AS_WINNER' }, awarded);
      expect(panel()).toHaveTextContent('You won this auction');
      won.unmount();

      show({ kind: 'ENDED' }, awarded);
      expect(panel()).toHaveTextContent('This auction has ended');
      expect(panel()).not.toHaveTextContent('You won');
    });

    test.each([
      ['REVOKED', 'Your participation in this auction was revoked'],
      ['DECLINED', 'You declined the invitation to this auction'],
      ['EXPIRED', 'Your invitation to this auction has expired'],
      ['CANCELLED', 'This invitation was cancelled'],
    ] as const)('an invitation that is %s says "%s" and offers nothing', (why, words) => {
      show({ kind: 'OUT', why, reason: null });

      expect(panel()).toHaveTextContent(words);
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    test('a revoke is told with the auctioneer’s reason', () => {
      show({ kind: 'OUT', why: 'REVOKED', reason: 'The registration could not be verified' });

      expect(panel()).toHaveTextContent('The registration could not be verified');
    });

    test('an account that may not take part is told so, and not offered to join', () => {
      show({ kind: 'CANNOT_TAKE_PART' });

      expect(panel()).toHaveTextContent('This account can’t take part in auctions');
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    test('an auction that is not published says that it is not open yet', () => {
      show({ kind: 'NOT_PUBLISHED' });

      expect(panel()).toHaveTextContent('This auction is not open yet');
    });
  });
});
