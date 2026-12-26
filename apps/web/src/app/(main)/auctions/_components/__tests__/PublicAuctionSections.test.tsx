import { render, screen, within } from '@testing-library/react';

import type { ViewerState } from '../../_lib/viewer-state';
import { AuctionSteps } from '../PublicAuctionSections';
import { auctionWith, DEPOSIT, PRICE, recordWith, TERMS } from '../../_testing/auction-fixture';

const rows = () => [...document.querySelectorAll('[data-slot="auction-step"]')];
const rowOf = (name: string) =>
  rows().find((row) => row.textContent?.includes(name)) as HTMLElement;

const TAKES_PART: ViewerState = { kind: 'STEPS_OPEN' };

describe('the steps of an auction', () => {
  test('are listed by phase, each with its name, its kind and whether it is required', () => {
    render(<AuctionSteps auction={auctionWith()} record={null} state={{ kind: 'VISITOR' }} />);

    const before = screen.getByRole('heading', { name: 'Before the auction' }).parentElement!;
    const after = screen.getByRole('heading', {
      name: 'After the auction, for the winner',
    }).parentElement!;
    expect(within(before).getAllByRole('listitem')).toHaveLength(2);
    expect(within(after).getAllByRole('listitem')).toHaveLength(1);
    expect(rowOf('Security deposit')).toHaveTextContent('Payment · Required');
    expect(rowOf('Winning amount')).toHaveTextContent('Payment · Required');
  });

  test('a step left with its kind’s own name does not say its kind twice', () => {
    render(<AuctionSteps auction={auctionWith()} record={null} state={{ kind: 'VISITOR' }} />);

    expect(rowOf('Terms and Conditions').textContent).toBe('1Terms and ConditionsRequired');
  });

  test('an optional step says so', () => {
    const auction = auctionWith();
    auction.workflow![1]!.mandatory = false;

    render(<AuctionSteps auction={auction} record={null} state={{ kind: 'VISITOR' }} />);

    expect(rowOf('Security deposit')).toHaveTextContent('Payment · Optional');
  });

  test('an auction that asks for nothing before it says so, in the words of its direction', () => {
    const selling = render(
      <AuctionSteps auction={auctionWith({ workflow: [] })} record={null} state={TAKES_PART} />,
    );
    expect(selling.container).toHaveTextContent(
      'Nothing is asked before this auction: whoever takes part can bid.',
    );
    expect(screen.queryByText('After the auction, for the winner')).not.toBeInTheDocument();
    selling.unmount();

    const buying = auctionWith({ workflow: null, direction: { REVERSE: 'Reverse' } });
    const { container } = render(
      <AuctionSteps auction={buying} record={null} state={TAKES_PART} />,
    );
    expect(container).toHaveTextContent('whoever takes part can ask.');
  });

  test.each<[ViewerState, string]>([
    [{ kind: 'VISITOR' }, 'Sign in and join to start.'],
    [{ kind: 'CAN_JOIN', announced: false }, 'Join to start.'],
    [{ kind: 'INVITED', acceptBy: null }, 'Accept the invitation to start.'],
  ])('who has an answer to give first reads what it is (%j)', (state, hint) => {
    const { container } = render(
      <AuctionSteps auction={auctionWith()} record={null} state={state} />,
    );

    expect(container).toHaveTextContent(hint);
  });

  test('who takes part is not told how to start', () => {
    const { container } = render(
      <AuctionSteps auction={auctionWith()} record={recordWith('NA')} state={TAKES_PART} />,
    );

    expect(container).not.toHaveTextContent('to start.');
  });

  test('someone who takes part reads how far they are with each step', () => {
    const record = recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'SUBMITTED' });

    render(<AuctionSteps auction={auctionWith()} record={record} state={TAKES_PART} />);

    expect(rowOf('Terms and Conditions')).toHaveAttribute('data-state', 'COMPLETED');
    expect(rowOf('Terms and Conditions')).toHaveTextContent('Done');
    expect(rowOf('Security deposit')).toHaveAttribute('data-state', 'SUBMITTED');
    expect(rowOf('Security deposit')).toHaveTextContent('Waiting for the auctioneer');
    // Not opened for them: the winner's step has no progress to show.
    expect(rowOf('Winning amount')).not.toHaveAttribute('data-state');
  });

  test('a rejected step shows the auctioneer’s reason', () => {
    const record = recordWith(
      'ACCEPTED',
      { [TERMS]: 'COMPLETED', [DEPOSIT]: 'REJECTED' },
      { [DEPOSIT]: 'The receipt cannot be read' },
    );

    render(<AuctionSteps auction={auctionWith()} record={record} state={TAKES_PART} />);

    expect(rowOf('Security deposit')).toHaveTextContent('Rejected');
    expect(rowOf('Security deposit')).toHaveTextContent('The receipt cannot be read');
  });

  test('the winner reads their progress on the step after the auction', () => {
    const record = recordWith('NA', {
      [TERMS]: 'COMPLETED',
      [DEPOSIT]: 'COMPLETED',
      [PRICE]: 'PENDING',
    });

    render(
      <AuctionSteps auction={auctionWith()} record={record} state={{ kind: 'ENDED_AS_WINNER' }} />,
    );

    expect(rowOf('Winning amount')).toHaveTextContent('To do');
  });

  test.each(['INVITED', 'ANNOUNCED', 'REVOKED', 'DECLINED'] as const)(
    'a record that only says %s shows nobody’s progress: nothing was worked on',
    (invitation) => {
      const record = recordWith(invitation, { [TERMS]: 'PENDING', [DEPOSIT]: 'PENDING' });

      render(
        <AuctionSteps
          auction={auctionWith()}
          record={record}
          state={{ kind: 'CAN_JOIN', announced: true }}
        />,
      );

      expect(rows().every((row) => !row.hasAttribute('data-state'))).toBe(true);
      expect(screen.queryByText('To do')).not.toBeInTheDocument();
    },
  );
});
