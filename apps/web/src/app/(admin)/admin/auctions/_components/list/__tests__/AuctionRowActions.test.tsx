import { getSession, type SessionInfo } from '@oxneer/api';
import type { QueryClient } from '@tanstack/react-query';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { P, type Permission } from '@/lib/permissions';

import {
  auctionIn,
  newQueryClient,
  prepareJsdomForMenus,
  renderOnPage,
} from '../../../testing/auction-testing';
import type { AuctionRowHandlers } from '../AuctionActionsMenu';
import { AuctionRowActions } from '../AuctionRowActions';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getSession: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const readSession = jest.mocked(getSession);

const handlers: AuctionRowHandlers = {
  onView: jest.fn(),
  onEdit: jest.fn(),
  onSchedule: jest.fn(),
  onReviewAndPublish: jest.fn(),
  onCancel: jest.fn(),
  onDelete: jest.fn(),
  busyIds: new Set(),
};

let client: QueryClient;

beforeAll(prepareJsdomForMenus);

beforeEach(() => {
  client = newQueryClient();
});

afterEach(() => {
  client.clear();
  jest.clearAllMocks();
});

function signedInWith(permissions: readonly (Permission | 'platform.superadmin')[]) {
  readSession.mockResolvedValue({
    username: 'viewer',
    permissions: [...permissions],
  } as SessionInfo);
}

/** Opens the menu of the row once the session is read, and answers the labels of its items. */
async function menuItemsOf(status: Parameters<typeof auctionIn>[0], waitFor?: string) {
  const auction = auctionIn(status);
  renderOnPage(client, <AuctionRowActions auction={auction} handlers={handlers} />);
  // The viewer is read after the first paint: until then only the view is offered.
  if (waitFor) await screen.findByRole('button', { name: waitFor });

  await userEvent.click(screen.getByRole('button', { name: 'More actions for Vintage watch' }));
  const items = await screen.findAllByRole('menuitem');
  return { auction, labels: items.map((item) => item.textContent) };
}

describe('the actions of a row, for someone who may do everything', () => {
  beforeEach(() => signedInWith(['platform.superadmin']));

  test('a scheduled auction: its setup, the way to its review, and deleting below a line', async () => {
    const { auction, labels } = await menuItemsOf('SCHEDULED', 'Edit Vintage watch');

    expect(labels).toEqual(['View details', 'Edit setup', 'Review and publish', 'Delete auction…']);

    await userEvent.click(screen.getByRole('menuitem', { name: 'Review and publish' }));
    expect(handlers.onReviewAndPublish).toHaveBeenCalledWith(auction);
  });

  test('a draft: "Set schedule" is there, and publishing says what it waits for', async () => {
    const { auction } = await menuItemsOf('DRAFT', 'Edit Vintage watch');

    const publish = screen.getByRole('menuitem', { name: /^Review and publish/ });
    expect(publish).toHaveAttribute('aria-disabled', 'true');
    expect(publish).toHaveTextContent(
      'Set its schedule first: an auction without one can’t be published',
    );
    await userEvent.click(publish);
    expect(handlers.onReviewAndPublish).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('menuitem', { name: 'Set schedule' }));
    expect(handlers.onSchedule).toHaveBeenCalledWith(auction);
  });

  test.each(['PUBLISHED', 'LIVE'] as const)(
    'a %s auction can be cancelled, not edited',
    async (status) => {
      renderOnPage(client, <AuctionRowActions auction={auctionIn(status)} handlers={handlers} />);
      await userEvent.click(screen.getByRole('button', { name: 'More actions for Vintage watch' }));

      const cancel = await screen.findByRole('menuitem', { name: 'Cancel auction…' });
      expect(screen.queryByRole('button', { name: 'Edit Vintage watch' })).not.toBeInTheDocument();
      expect(screen.queryByRole('menuitem', { name: 'Delete auction…' })).not.toBeInTheDocument();

      await userEvent.click(cancel);
      expect(handlers.onCancel).toHaveBeenCalledTimes(1);
    },
  );
});

describe('the actions of a row, by permission', () => {
  test('someone who may only read gets the view, and no pencil', async () => {
    signedInWith([P.auctions.read]);

    const { labels } = await menuItemsOf('SCHEDULED');

    expect(labels).toEqual(['View details']);
    expect(screen.queryByRole('button', { name: 'Edit Vintage watch' })).not.toBeInTheDocument();
  });

  test('the permission to delete alone shows the delete, and nothing else to change', async () => {
    signedInWith([P.auctions.read, P.auctions.delete]);
    renderOnPage(client, <AuctionRowActions auction={auctionIn('DRAFT')} handlers={handlers} />);

    await userEvent.click(screen.getByRole('button', { name: 'More actions for Vintage watch' }));
    // The session is read after the menu opened: the item arrives with it.
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete auction…' }));

    expect(handlers.onDelete).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Edit Vintage watch' })).not.toBeInTheDocument();
  });

  test('a row whose action is running shows it, and its menu waits', async () => {
    signedInWith(['platform.superadmin']);
    const auction = auctionIn('PUBLISHED');
    renderOnPage(
      client,
      <AuctionRowActions
        auction={auction}
        handlers={{ ...handlers, busyIds: new Set([auction.id]) }}
      />,
    );

    expect(screen.getByRole('button', { name: 'More actions for Vintage watch' })).toBeDisabled();
  });
});
