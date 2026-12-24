import { ApiProblem, problemOfAnswer, problemOfNoAnswer } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ChangedElsewhereNotice } from '../ChangedElsewhereNotice';
import { ConflictDialog } from '../ConflictDialog';
import { ProblemState } from '../ProblemState';

/** A refusal, as the backend answered it. */
function recordedProblem(file: string): ApiProblem {
  const answer = recordedAnswer(file);
  return problemOfAnswer(answer.status, answer.body);
}

const backToUsers = { href: '/admin/users', label: 'Back to users' };

/** A promise the test settles when it wants to. */
function held() {
  let release = () => {};
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

describe('ProblemState', () => {
  test('not found: says so, offers the way back, and no “try again”', () => {
    const notFound = recordedProblem('081-visible-anonymous-FAILED.json');

    render(
      <ProblemState problem={notFound} what="auction" onRetry={jest.fn()} back={backToUsers} />,
    );

    expect(screen.getByRole('heading', { name: 'This auction was not found' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Back to users' })).toHaveAttribute(
      'href',
      '/admin/users',
    );
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });

  test('a missing permission: “no access”, not the backend’s “Access Denied”', () => {
    const denied = recordedProblem('182-forbidden-users.json');

    render(<ProblemState problem={denied} what="user" onRetry={jest.fn()} back={backToUsers} />);

    expect(
      screen.getByRole('heading', { name: 'You don’t have access to this user' }),
    ).toBeVisible();
    expect(screen.queryByText('Access Denied')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to users' })).toBeVisible();
  });

  test('a 403 with a code of the backend’s own: its words, and no “try again”', () => {
    const winnerOnly = new ApiProblem({
      status: 403,
      code: 'settlement-step-winner-only',
      title: 'Forbidden',
      detail: 'Only the winner completes this step',
    });

    render(<ProblemState problem={winnerOnly} what="step" onRetry={jest.fn()} />);

    expect(screen.getByRole('heading', { name: 'You can’t open this step' })).toBeVisible();
    expect(screen.getByText('Only the winner completes this step')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });

  test('no connection: says so and reads again on “Try again”', async () => {
    const onRetry = jest.fn();
    render(<ProblemState problem={problemOfNoAnswer()} what="user" onRetry={onRetry} />);

    expect(screen.getByRole('heading', { name: 'The server could not be reached' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test('any other refusal: the backend’s own words', () => {
    const refused = recordedProblem('148-auctions-list-all.json');

    render(<ProblemState problem={refused} what="list" onRetry={jest.fn()} />);

    expect(screen.getByRole('heading', { name: 'This list could not be loaded' })).toBeVisible();
    expect(screen.getByText(/Invalid sort property: createdAt/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();
  });

  test('a fault of the server: no technical text, but the code for the bug report', () => {
    const fault = new ApiProblem({
      status: 500,
      code: 'auction-without-schedule',
      title: 'Internal Server Error',
      detail: 'NullPointerException at AuctionService.java:214',
    });

    render(<ProblemState problem={fault} what="auction" onRetry={jest.fn()} />);

    expect(screen.getByRole('heading', { name: 'Something went wrong on our side' })).toBeVisible();
    expect(screen.getByText(/auction-without-schedule/)).toBeVisible();
    expect(screen.queryByText(/NullPointerException/)).not.toBeInTheDocument();
  });

  test('a payment gateway that is down: try again in a moment', () => {
    const down = new ApiProblem({ status: 503, code: 'x', title: 'x', detail: 'gateway' });

    render(<ProblemState problem={down} what="payment" onRetry={jest.fn()} />);

    expect(screen.getByText('Try again in a moment.')).toBeVisible();
  });

  test('a fault of the page itself is no answer of the backend', () => {
    render(
      <ProblemState problem={new TypeError('x is undefined')} what="user" onRetry={jest.fn()} />,
    );

    expect(screen.getByRole('heading', { name: 'This user could not be shown' })).toBeVisible();
    expect(screen.queryByText(/undefined/)).not.toBeInTheDocument();
  });

  test('offers no “try again” without a way to read again', () => {
    render(<ProblemState problem={problemOfNoAnswer()} what="user" />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('is announced', () => {
    render(<ProblemState problem={problemOfNoAnswer()} what="user" />);

    expect(screen.getByRole('alert')).toHaveTextContent('The server could not be reached');
  });
});

describe('ConflictDialog', () => {
  function renderDialog(handlers: Partial<Parameters<typeof ConflictDialog>[0]> = {}) {
    const props = {
      open: true,
      what: 'user',
      onReloadKeepingMine: jest.fn(),
      onDiscardMine: jest.fn(),
      ...handlers,
    };
    render(<ConflictDialog {...props} />);
    return props;
  }

  test('says that nothing was saved, and what the person can do', () => {
    renderDialog();

    const dialog = screen.getByRole('alertdialog', { name: 'Someone else changed this user' });
    expect(dialog).toHaveTextContent('Your changes were not saved');
  });

  test('is not there while there is no conflict', () => {
    renderDialog({ open: false });

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  test('“Reload and keep my changes” is where the keyboard starts, and does that', async () => {
    const { onReloadKeepingMine, onDiscardMine } = renderDialog();
    const keep = screen.getByRole('button', { name: 'Reload and keep my changes' });

    expect(keep).toHaveFocus();
    await userEvent.click(keep);

    expect(onReloadKeepingMine).toHaveBeenCalledTimes(1);
    expect(onDiscardMine).not.toHaveBeenCalled();
  });

  test('“Discard my changes” reloads without them', async () => {
    const { onReloadKeepingMine, onDiscardMine } = renderDialog();

    await userEvent.click(screen.getByRole('button', { name: 'Discard my changes' }));

    expect(onDiscardMine).toHaveBeenCalledTimes(1);
    expect(onReloadKeepingMine).not.toHaveBeenCalled();
  });

  test('Escape does not close it: one of the two is chosen', async () => {
    const { onReloadKeepingMine, onDiscardMine } = renderDialog();

    await userEvent.keyboard('{Escape}');

    expect(screen.getByRole('alertdialog')).toBeVisible();
    expect(onReloadKeepingMine).not.toHaveBeenCalled();
    expect(onDiscardMine).not.toHaveBeenCalled();
  });

  test('while the reload runs, neither choice can be made again', async () => {
    const reload = held();
    const onReloadKeepingMine = jest.fn(() => reload.promise);
    renderDialog({ onReloadKeepingMine });

    await userEvent.click(screen.getByRole('button', { name: 'Reload and keep my changes' }));

    expect(screen.getByRole('button', { name: 'Reload and keep my changes' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Discard my changes' })).toBeDisabled();

    await act(async () => {
      reload.release();
      await reload.promise;
    });
    expect(screen.getByRole('button', { name: 'Discard my changes' })).toBeEnabled();
    expect(onReloadKeepingMine).toHaveBeenCalledTimes(1);
  });
});

describe('ChangedElsewhereNotice', () => {
  test('a form without changes of its own: reload', async () => {
    const onReload = jest.fn();
    render(<ChangedElsewhereNotice what="user" onReload={onReload} />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Someone else changed this user. Reload to see the latest version.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }));

    expect(onReload).toHaveBeenCalledTimes(1);
  });

  test('a form with changes of its own: a reload loses nothing unasked', async () => {
    const onReload = jest.fn();
    const onReloadKeepingMine = jest.fn();
    render(
      <ChangedElsewhereNotice
        what="auction"
        onReload={onReload}
        onReloadKeepingMine={onReloadKeepingMine}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('a save now would be refused');
    expect(screen.queryByRole('button', { name: 'Reload' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reload and keep my changes' }));

    expect(onReloadKeepingMine).toHaveBeenCalledTimes(1);
    expect(onReload).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Discard my changes' }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  test('its buttons do not send the form they stand in', async () => {
    const onSubmit = jest.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <ChangedElsewhereNotice what="user" onReload={jest.fn()} onReloadKeepingMine={jest.fn()} />
      </form>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Reload and keep my changes' }));
    await userEvent.click(screen.getByRole('button', { name: 'Discard my changes' }));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('while the reload runs, it cannot be asked for again', async () => {
    const reload = held();
    const onReload = jest.fn(() => reload.promise);
    render(<ChangedElsewhereNotice what="user" onReload={onReload} />);

    await userEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(screen.getByRole('button', { name: 'Reload' })).toBeDisabled();

    await act(async () => {
      reload.release();
      await reload.promise;
    });
    expect(screen.getByRole('button', { name: 'Reload' })).toBeEnabled();
  });
});
