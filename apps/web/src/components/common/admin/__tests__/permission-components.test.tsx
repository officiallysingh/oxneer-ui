import type { SessionInfo } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  TooltipProvider,
} from '@oxneer/ui';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Trash2 } from 'lucide-react';

import { P, viewerOf, type ActionState } from '@/lib/permissions';

import { ActionMenuItem } from '../ActionMenuItem';
import { Can } from '../Can';
import { NoAccess } from '../NoAccess';

let signedIn: SessionInfo | null = null;
jest.mock('@/hooks/useSession', () => ({
  useSession: () => ({ user: signedIn, viewer: viewerOf(signedIn) }),
}));

/** A user with the role `auctions.admin`. */
const auctioneer = recordedAnswer('020-me-auctioneer.json').body as SessionInfo;
const superadmin: SessionInfo = { ...auctioneer, permissions: ['platform.superadmin'] };

// Radix measures and scrolls; jsdom has neither.
beforeAll(() => {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => {};
});

beforeEach(() => {
  signedIn = auctioneer;
});

describe('Can', () => {
  test('shows its children to a user who holds the permission', () => {
    render(<Can permission={P.auctions.publish}>Publish</Can>);

    expect(screen.getByText('Publish')).toBeInTheDocument();
  });

  test('shows nothing to a user who lacks it', () => {
    const { container } = render(<Can permission={P.users.create}>Add user</Can>);

    expect(container).toBeEmptyDOMElement();
  });

  test('shows the fallback instead, when there is one', () => {
    render(
      <Can permission={P.users.create} fallback="Ask an administrator">
        Add user
      </Can>,
    );

    expect(screen.getByText('Ask an administrator')).toBeInTheDocument();
    expect(screen.queryByText('Add user')).not.toBeInTheDocument();
  });

  test('of several permissions one is enough', () => {
    render(<Can permission={[P.users.create, P.auctions.cancel]}>Either</Can>);

    expect(screen.getByText('Either')).toBeInTheDocument();
  });

  test('shows everything to who holds everything, and nothing to nobody', () => {
    signedIn = superadmin;
    const { unmount } = render(<Can permission={P.users.create}>Add user</Can>);
    expect(screen.getByText('Add user')).toBeInTheDocument();
    unmount();

    signedIn = null;
    render(<Can permission={P.auctions.read}>Auctions</Can>);
    expect(screen.queryByText('Auctions')).not.toBeInTheDocument();
  });
});

describe('ActionMenuItem', () => {
  const onSelect = jest.fn();

  beforeEach(() => onSelect.mockClear());

  function renderInMenu(state: ActionState) {
    render(
      <TooltipProvider delayDuration={0}>
        <DropdownMenu>
          <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
          <DropdownMenuContent>
            <ActionMenuItem state={state} icon={Trash2} label="Delete user" onSelect={onSelect} />
          </DropdownMenuContent>
        </DropdownMenu>
      </TooltipProvider>,
    );
  }

  async function openMenu() {
    const person = userEvent.setup();
    await person.click(screen.getByRole('button', { name: 'Actions' }));
    return person;
  }

  test('an enabled action is done when it is chosen', async () => {
    renderInMenu({ action: 'delete', enabled: true });
    const person = await openMenu();

    await person.click(screen.getByRole('menuitem', { name: 'Delete user' }));

    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  test('a disabled action is not done, says why, and leaves the menu open', async () => {
    renderInMenu({
      action: 'delete',
      enabled: false,
      reason: 'You cannot delete your own account',
    });
    const person = await openMenu();
    const item = screen.getByRole('menuitem', { name: /Delete user/ });

    expect(item).toHaveAttribute('aria-disabled', 'true');
    expect(item).toHaveAccessibleName(
      'Delete user (not available: You cannot delete your own account)',
    );

    await person.click(item);

    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole('menuitem', { name: /Delete user/ })).toBeInTheDocument();
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'You cannot delete your own account',
    );
  });

  test('a disabled action is reached by the keyboard, and Enter does not do it', async () => {
    renderInMenu({
      action: 'delete',
      enabled: false,
      reason: 'You cannot delete your own account',
    });
    const person = userEvent.setup();
    screen.getByRole('button', { name: 'Actions' }).focus();
    await person.keyboard('{Enter}');
    await person.keyboard('{ArrowDown}');

    expect(screen.getByRole('menuitem', { name: /Delete user/ })).toHaveFocus();

    await person.keyboard('{Enter}');

    expect(onSelect).not.toHaveBeenCalled();
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'You cannot delete your own account',
    );
  });
});

describe('NoAccess', () => {
  test('names what the person may not open, and offers the way out', () => {
    render(<NoAccess what="Users" action={<button type="button">Go to Auctions</button>} />);

    expect(screen.getByRole('heading', { name: 'You don’t have access to Users' })).toBeVisible();
    expect(screen.getByText(/Ask an administrator/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Go to Auctions' })).toBeVisible();
  });

  test('speaks of the page when it is not named', () => {
    render(<NoAccess />);

    expect(
      screen.getByRole('heading', { name: 'You don’t have access to this page' }),
    ).toBeVisible();
  });
});
