import { act, render, screen } from '@testing-library/react';
import type { Auction } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import { serverClockOffset } from '@/lib/format';

import { Countdown } from '../Countdown';
import { DateTime } from '../DateTime';
import { Money } from '../Money';

let viewerZone = 'Asia/Kolkata';
jest.mock('@/hooks/useViewerTimeZone', () => ({ useViewerTimeZone: () => viewerZone }));

const liveAuction = recordedAnswer('066-auction-LIVE.json').body as Auction;
/** `2026-12-24T13:19:47.547+05:30` */
const closesAt = liveAuction.closesAt as string;
const closesAtMs = new Date(closesAt).getTime();

const SECOND = 1_000;
const MINUTE = 60 * SECOND;

function passTime(milliseconds: number) {
  act(() => {
    jest.advanceTimersByTime(milliseconds);
  });
}

describe('Countdown', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  test('runs to the recorded auction’s closesAt, second by second', () => {
    jest.setSystemTime(closesAtMs - (12 * MINUTE + 5 * SECOND));
    render(<Countdown to={closesAt} />);

    expect(screen.getByRole('timer')).toHaveTextContent('12m 05s');

    passTime(SECOND);
    expect(screen.getByRole('timer')).toHaveTextContent('12m 04s');

    passTime(12 * MINUTE);
    expect(screen.getByRole('timer')).toHaveTextContent('0m 04s');
  });

  test('says so once closesAt has passed, and stays there', () => {
    jest.setSystemTime(closesAtMs - 2 * SECOND);
    render(<Countdown to={closesAt} />);

    passTime(2 * SECOND);
    expect(screen.getByRole('timer')).toHaveTextContent('Ended');

    passTime(10 * MINUTE);
    expect(screen.getByRole('timer')).toHaveTextContent('Ended');
  });

  test('follows a close that a soft close moved', () => {
    jest.setSystemTime(closesAtMs - 30 * SECOND);
    const { rerender } = render(<Countdown to={closesAt} />);
    expect(screen.getByRole('timer')).toHaveTextContent('0m 30s');

    const movedBy = 2 * MINUTE;
    rerender(<Countdown to={new Date(closesAtMs + movedBy).toISOString()} />);

    expect(screen.getByRole('timer')).toHaveTextContent('2m 30s');
  });

  test('counts against the server’s clock where the device’s is behind', () => {
    const deviceNow = closesAtMs - 5 * MINUTE;
    jest.setSystemTime(deviceNow);
    const serverTime = new Date(deviceNow + 40 * SECOND).toISOString();

    render(<Countdown to={closesAt} clockOffsetMs={serverClockOffset(serverTime, deviceNow)} />);

    expect(screen.getByRole('timer')).toHaveTextContent('4m 20s');
  });

  test('counts against the server’s clock where the device’s is ahead', () => {
    const deviceNow = closesAtMs + 10 * SECOND;
    jest.setSystemTime(deviceNow);
    const serverTime = new Date(closesAtMs - 20 * SECOND).toISOString();

    render(<Countdown to={closesAt} clockOffsetMs={serverClockOffset(serverTime, deviceNow)} />);

    expect(screen.getByRole('timer')).toHaveTextContent('0m 20s');
  });

  test('shows the screen’s own words for the end', () => {
    jest.setSystemTime(closesAtMs + SECOND);
    render(<Countdown to={closesAt} ended="Closing…" />);

    expect(screen.getByRole('timer')).toHaveTextContent('Closing…');
  });

  test('stops its clock when it leaves the page', () => {
    jest.setSystemTime(closesAtMs - MINUTE);
    const { unmount } = render(<Countdown to={closesAt} />);

    unmount();

    expect(jest.getTimerCount()).toBe(0);
  });
});

/** The one time element of the page. */
function shownTime(): HTMLElement {
  const time = document.querySelector('time');
  if (!time) throw new Error('No time is shown');
  return time;
}

describe('DateTime', () => {
  beforeEach(() => {
    viewerZone = 'Asia/Kolkata';
  });

  test('shows the recorded close in the viewer’s zone', () => {
    render(<DateTime value={closesAt} />);

    expect(shownTime()).toHaveTextContent(/^24 Dec 2026, 1:19 PM IST$/);
  });

  test('carries the instant itself for a machine', () => {
    render(<DateTime value={closesAt} />);

    expect(shownTime()).toHaveAttribute('datetime', '2026-12-24T07:49:47.547Z');
  });

  test('a viewer in another zone reads both their time and the auction’s', () => {
    viewerZone = 'Asia/Dubai';

    render(<DateTime value={closesAt} auctionZone="Asia/Kolkata" />);

    expect(shownTime()).toHaveTextContent(
      /^24 Dec 2026, 11:49 AM GST \(your time\) · 24 Dec 2026, 1:19 PM IST \(auction time\)$/,
    );
  });

  test('neither of the two times is broken across lines', () => {
    viewerZone = 'Asia/Dubai';

    render(<DateTime value={closesAt} auctionZone="Asia/Kolkata" />);

    expect(screen.getByText('24 Dec 2026, 11:49 AM GST (your time)')).toHaveClass(
      'whitespace-nowrap',
    );
    expect(screen.getByText('24 Dec 2026, 1:19 PM IST (auction time)')).toHaveClass(
      'whitespace-nowrap',
    );
  });

  test('a viewer in the auction’s zone reads one time', () => {
    render(<DateTime value={closesAt} auctionZone="Asia/Calcutta" />);

    expect(shownTime()).toHaveTextContent(/^24 Dec 2026, 1:19 PM IST$/);
  });

  test('without the auction’s zone a viewer elsewhere reads their own time only', () => {
    viewerZone = 'Asia/Dubai';

    render(<DateTime value={closesAt} />);

    expect(shownTime()).toHaveTextContent(/^24 Dec 2026, 11:49 AM GST$/);
  });

  test.each([null, undefined, ''])('nothing to show (%p) is a dash', (value) => {
    render(<DateTime value={value} />);

    expect(screen.getByText('—')).toBeInTheDocument();
    expect(document.querySelector('time')).toBeNull();
  });
});

describe('Money', () => {
  test('shows an amount in the auction’s currency', () => {
    render(<Money amount={10300} currency="INR" />);

    expect(screen.getByText('₹10,300.00')).toBeInTheDocument();
  });

  test('shows zero as an amount, not as nothing', () => {
    render(<Money amount={0} currency="INR" />);

    expect(screen.getByText('₹0.00')).toBeInTheDocument();
  });

  test('follows the currency’s own decimals', () => {
    render(<Money amount={1500} currency="JPY" />);

    expect(screen.getByText('¥1,500')).toBeInTheDocument();
  });

  test.each([null, undefined])('a price the viewer may not read (%p) is a dash', (amount) => {
    render(<Money amount={amount} currency="INR" />);

    expect(screen.getByText('—')).toBeInTheDocument();
  });
});
