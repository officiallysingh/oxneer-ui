import { getSession, type AuctionAttention, type SessionInfo } from '@oxneer/api';
import type { QueryClient } from '@tanstack/react-query';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { P, type Permission } from '@/lib/permissions';

import type { AuctionsAttention } from '../../../_hooks/useAuctionAttention';
import { attentionByAuction } from '../../../_lib/auction-display';
import { newQueryClient, refused, renderOnPage } from '../../../testing/auction-testing';
import { NeedsAttention, SHOWN_AT_FIRST } from '../NeedsAttention';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getSession: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const readSession = jest.mocked(getSession);

// As auctioneer.md shows an entry ("Auctions that need attention").
const SETTLEMENT: AuctionAttention = {
  auctionId: '65f014c3e9dc326dd15edef7',
  title: 'Dell laptops auction',
  referenceId: 'REF-2026-17',
  status: { AWARDED: 'Awarded' },
  reason: { SETTLEMENT_OVERDUE: 'Settlement overdue' },
  overdueSince: '2026-11-14T12:00:00+05:30',
  message:
    'The winner did not complete Winning amount by 14 Nov, 2026 12:00PM IST. Running it ends the auction as unfulfilled.',
  participantId: '6650f1c2a8b4e93d2c1f0b77',
  stepId: '6650f1c2a8b4e93d2c1f0b78',
  stepName: 'Winning amount',
  actions: ['RUN_NOW', 'COMPLETE_STEP', 'DECLARE_DEFAULT'],
};
const START: AuctionAttention = {
  auctionId: '65f014c3e9dc326dd15edeb1',
  title: 'Vintage watch',
  status: { PUBLISHED: 'Published' },
  reason: { START_OVERDUE: 'Start overdue' },
  overdueSince: '2026-12-10T09:00:00+05:30',
  message: 'The auction did not start at 10 Dec, 2026 09:00AM IST. Running it starts it now.',
  actions: ['RUN_NOW', 'CANCEL'],
};

const onRun = jest.fn();
const onCancel = jest.fn();
let client: QueryClient;

beforeEach(() => {
  jest.resetAllMocks();
  client = newQueryClient();
});

afterEach(() => client.clear());

function signedInWith(...permissions: (Permission | 'platform.superadmin')[]) {
  readSession.mockResolvedValue({ username: 'viewer', permissions } as SessionInfo);
}

function attentionOf(entries: AuctionAttention[], problem: unknown = null): AuctionsAttention {
  return {
    entries,
    byAuction: attentionByAuction(entries),
    problem,
    isRead: true,
    readAgain: jest.fn(),
  };
}

function renderBlock(attention: AuctionsAttention) {
  return renderOnPage(
    client,
    <NeedsAttention attention={attention} busyIds={new Set()} onRun={onRun} onCancel={onCancel} />,
  );
}

test('nothing waits: the block is not there', () => {
  signedInWith('platform.superadmin');

  const { container } = renderBlock(attentionOf([]));

  expect(container).toBeEmptyDOMElement();
});

test('an entry says which auction, why, since when, and what happened', async () => {
  signedInWith('platform.superadmin');
  renderBlock(attentionOf([SETTLEMENT]));

  const block = screen.getByRole('region', { name: 'Needs attention' });
  expect(within(block).getByText('1 auction')).toBeInTheDocument();
  const title = within(block).getByRole('link', { name: 'Dell laptops auction' });
  expect(title).toHaveAttribute('href', '/admin/auctions/65f014c3e9dc326dd15edef7/view');
  expect(within(block).getByText('REF-2026-17')).toBeInTheDocument();
  expect(within(block).getByText('Awarded')).toBeInTheDocument();
  expect(within(block).getByText('Settlement overdue')).toBeInTheDocument();
  expect(within(block).getByText(/^since 14 Nov 2026, /)).toBeInTheDocument();
  expect(within(block).getByText(/Running it ends the auction as unfulfilled\.$/)).toBeVisible();
  // The step is decided where the participants are: the button opens that participant on it.
  expect(
    await within(block).findByRole('link', { name: 'Decide on “Winning amount”' }),
  ).toHaveAttribute(
    'href',
    '/admin/auctions/65f014c3e9dc326dd15edef7/view?tab=people&participant=6650f1c2a8b4e93d2c1f0b77&step=6650f1c2a8b4e93d2c1f0b78',
  );
});

test('"Run it now" and "Cancel auction…" hand the entry to the page, which asks first', async () => {
  signedInWith('platform.superadmin');
  renderBlock(attentionOf([START]));

  await userEvent.click(await screen.findByRole('button', { name: 'Run “Vintage watch” now' }));
  expect(onRun).toHaveBeenCalledWith(START);

  await userEvent.click(screen.getByRole('button', { name: 'Cancel “Vintage watch”' }));
  expect(onCancel).toHaveBeenCalledWith(START);
});

test('someone who may only read sees the entry, without a button to run or cancel', async () => {
  signedInWith(P.auctions.read);
  renderBlock(attentionOf([START]));

  expect(await screen.findByText('Start overdue')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Run/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Cancel/ })).not.toBeInTheDocument();
});

test('the permission to cancel alone shows the cancel only', async () => {
  signedInWith(P.auctions.read, P.auctions.cancel);
  renderBlock(attentionOf([START]));

  expect(await screen.findByRole('button', { name: 'Cancel “Vintage watch”' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: /Run/ })).not.toBeInTheDocument();
});

test('an auction an action runs on has its buttons waiting', async () => {
  signedInWith('platform.superadmin');
  renderOnPage(
    client,
    <NeedsAttention
      attention={attentionOf([START])}
      busyIds={new Set([START.auctionId ?? ''])}
      onRun={onRun}
      onCancel={onCancel}
    />,
  );

  expect(await screen.findByRole('button', { name: 'Run “Vintage watch” now' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Cancel “Vintage watch”' })).toBeDisabled();
});

/** As many entries as asked for, each its own auction, in the platform's order. */
function waiting(count: number): AuctionAttention[] {
  return Array.from({ length: count }, (_, index) => ({
    ...START,
    auctionId: `auction-${index + 1}`,
    title: `Auction ${index + 1}`,
  }));
}

function titlesShown(): string[] {
  const block = screen.getByRole('region', { name: 'Needs attention' });
  return within(block)
    .getAllByRole('listitem')
    .map((entry) => within(entry).getAllByRole('link')[0]?.textContent ?? '');
}

test('as many entries as are shown at first are all there, with nothing to open', () => {
  signedInWith('platform.superadmin');
  renderBlock(attentionOf(waiting(SHOWN_AT_FIRST)));

  expect(titlesShown()).toEqual(['Auction 1', 'Auction 2', 'Auction 3']);
  expect(screen.queryByRole('button', { name: /^Show / })).not.toBeInTheDocument();
});

test('of many entries the first three show, the count says how many wait, and the rest open on request', async () => {
  signedInWith('platform.superadmin');
  renderBlock(attentionOf(waiting(12)));

  // The list below keeps its place on the first screen, however many auctions wait.
  expect(titlesShown()).toEqual(['Auction 1', 'Auction 2', 'Auction 3']);
  expect(screen.getByText('12 auctions')).toBeInTheDocument();
  const all = screen.getByRole('button', { name: 'Show all 12' });
  expect(all).toHaveAttribute('aria-expanded', 'false');

  await userEvent.click(all);

  expect(titlesShown()).toHaveLength(12);
  expect(titlesShown().at(-1)).toBe('Auction 12');
  const fewer = screen.getByRole('button', { name: 'Show the first 3' });
  expect(fewer).toHaveAttribute('aria-expanded', 'true');

  await userEvent.click(fewer);

  expect(titlesShown()).toHaveLength(SHOWN_AT_FIRST);
});

test('one entry more than is shown at first is opened the same way', async () => {
  signedInWith('platform.superadmin');
  renderBlock(attentionOf(waiting(SHOWN_AT_FIRST + 1)));

  expect(titlesShown()).toHaveLength(SHOWN_AT_FIRST);

  await userEvent.click(screen.getByRole('button', { name: 'Show all 4' }));

  expect(titlesShown()).toHaveLength(4);
});

test('a read that failed says so, and is not taken for "nothing waits"', async () => {
  signedInWith('platform.superadmin');
  const attention = attentionOf([], refused(500, 'internal-server-error', 'Something went wrong'));
  renderBlock(attention);

  expect(screen.getByRole('alert')).toHaveTextContent(
    'Whether an auction needs attention could not be read.',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(attention.readAgain).toHaveBeenCalledTimes(1);
});
