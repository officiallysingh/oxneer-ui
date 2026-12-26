import type { Auction, OwnParticipant } from '@oxneer/api';
import { fireEvent, render, screen, within } from '@testing-library/react';

import { checklistOf } from '../../_lib/step-checklist';
import type { ViewerState } from '../../_lib/viewer-state';
import { AuctionSteps } from '../AuctionSteps';
import {
  at,
  auctionWith,
  DEPOSIT,
  NOW,
  PRICE,
  recordWith,
  TERMS,
} from '../../_testing/auction-fixture';

const onSkip = jest.fn();
const onOpen = jest.fn();
const skips = () => screen.queryAllByRole('button', { name: /^Skip / });

const rows = () => [...document.querySelectorAll('[data-slot="auction-step"]')];
const rowOf = (name: string) =>
  rows().find((row) => row.textContent?.includes(name)) as HTMLElement;
const slotIn = (row: HTMLElement, slot: string) => row.querySelector(`[data-slot="${slot}"]`);

const VISITOR: ViewerState = { kind: 'VISITOR' };
const TAKES_PART: ViewerState = { kind: 'STEPS_OPEN' };

interface Shown {
  auction?: Auction;
  record?: OwnParticipant | null;
  state?: ViewerState;
  now?: number;
  skippingStepId?: string | null;
}

function show({
  auction = auctionWith(),
  record = null,
  state = VISITOR,
  now = NOW,
  skippingStepId = null,
}: Shown = {}) {
  return render(
    <AuctionSteps
      auction={auction}
      checklist={checklistOf(auction, record, now)}
      state={state}
      onOpen={onOpen}
      onSkip={onSkip}
      skippingStepId={skippingStepId}
    />,
  );
}

/** The fixture's auction with one of its steps changed. */
function auctionWithStep(stepId: string, part: Record<string, unknown>, rest = {}): Auction {
  const auction = auctionWith(rest);
  const workflow = auction.workflow!.map((step) =>
    step.id === stepId ? { ...step, ...part } : step,
  );
  return { ...auction, workflow } as Auction;
}

/** A record whose one step carries more than its state. */
function recordWithProgress(
  stepId: string,
  part: Record<string, unknown>,
  states = {},
): OwnParticipant {
  const record = recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'PENDING', ...states });
  const stepProgress = record.stepProgress!.map((progress) =>
    progress.stepId === stepId ? { ...progress, ...part } : progress,
  );
  return { ...record, stepProgress } as OwnParticipant;
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  onSkip.mockReset();
  onOpen.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('the steps of an auction', () => {
  test('are listed by phase, each with its name, its kind and whether it is required', () => {
    show();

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
    show();

    expect(rowOf('Terms and Conditions').textContent).toMatch(/^1Terms and ConditionsRequiredDue /);
  });

  test('an optional step says so', () => {
    show({ auction: auctionWithStep(DEPOSIT, { mandatory: false }) });

    expect(rowOf('Security deposit')).toHaveTextContent('Payment · Optional');
  });

  test('what the auctioneer wrote about a step is shown; the kind’s own name put there is not', () => {
    const written = auctionWithStep(TERMS, { description: 'Read them before you bid.' });
    const first = show({ auction: written });
    expect(rowOf('Terms and Conditions')).toHaveTextContent('Read them before you bid.');
    first.unmount();

    const unwritten = auctionWithStep(TERMS, {
      type: { TNC_FORM_STEP: 'TnC Form Step' },
      description: 'TnC Form Step',
    });
    show({ auction: unwritten });
    expect(rowOf('Terms and Conditions')).not.toHaveTextContent('TnC Form Step');
  });

  test('an auction that asks for nothing before it says so, in the words of its direction', () => {
    const selling = show({ auction: auctionWith({ workflow: [] }), state: TAKES_PART });
    expect(selling.container).toHaveTextContent(
      'Nothing is asked before this auction: whoever takes part can bid.',
    );
    expect(screen.queryByText('After the auction, for the winner')).not.toBeInTheDocument();
    selling.unmount();

    const buying = auctionWith({ workflow: null, direction: { REVERSE: 'Reverse' } });
    const { container } = show({ auction: buying, state: TAKES_PART });
    expect(container).toHaveTextContent('whoever takes part can ask.');
  });

  test.each<[ViewerState, string]>([
    [{ kind: 'VISITOR' }, 'Sign in and join to start.'],
    [{ kind: 'CAN_JOIN', announced: false }, 'Join to start.'],
    [{ kind: 'INVITED', acceptBy: null }, 'Accept the invitation to start.'],
  ])('who has an answer to give first reads what it is (%j)', (state, hint) => {
    const { container } = show({ state });

    expect(container).toHaveTextContent(hint);
  });

  test('who takes part is not told how to start', () => {
    const { container } = show({ record: recordWith('NA'), state: TAKES_PART });

    expect(container).not.toHaveTextContent('to start.');
  });
});

describe('how far someone who takes part is', () => {
  test('each step says its state', () => {
    const record = recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'SUBMITTED' });

    show({ record, state: TAKES_PART });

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

    show({ record, state: TAKES_PART });

    expect(rowOf('Security deposit')).toHaveTextContent('Rejected');
    expect(slotIn(rowOf('Security deposit'), 'step-rejection')).toHaveTextContent(
      'The receipt cannot be read',
    );
  });

  test.each(['INVITED', 'ANNOUNCED', 'REVOKED', 'DECLINED'] as const)(
    'a record that only says %s shows nobody’s progress: nothing was worked on',
    (invitation) => {
      const record = recordWith(invitation, { [TERMS]: 'PENDING', [DEPOSIT]: 'PENDING' });

      show({ record, state: { kind: 'INVITED', acceptBy: null } });

      for (const row of rows()) expect(row).not.toHaveAttribute('data-state');
      expect(screen.queryByText('To do')).not.toBeInTheDocument();
    },
  );

  test.each<[ViewerState['kind'], Record<string, string>, string]>([
    [
      'STEPS_OPEN',
      { [TERMS]: 'PENDING', [DEPOSIT]: 'PENDING' },
      '2 steps left before you can bid.',
    ],
    [
      'STEPS_OPEN',
      { [TERMS]: 'COMPLETED', [DEPOSIT]: 'SUBMITTED' },
      'Waiting for the auctioneer to confirm 1 step.',
    ],
    ['READY', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'COMPLETED' }, 'You’re ready to bid.'],
  ])('what is left before the first offer is said (%s, %j)', (kind, states, text) => {
    show({ record: recordWith('NA', states as never), state: { kind } as ViewerState });

    expect(document.querySelector('[data-slot="steps-left"]')).toHaveTextContent(text);
  });

  test.each<ViewerState>([
    { kind: 'VISITOR' },
    { kind: 'CAN_JOIN', announced: false },
    { kind: 'LIVE' },
    { kind: 'ENDED' },
    { kind: 'ENTRY_CLOSED', closedAt: null, isSignedIn: true },
  ])('nothing is said of what is left to someone it is not for (%j)', (state) => {
    show({ record: recordWith('NA', { [TERMS]: 'PENDING' }), state });

    expect(document.querySelector('[data-slot="steps-left"]')).toBeNull();
  });
});

describe('until when a step can be done', () => {
  test('a step still to do names its due time, with the auction’s clock', () => {
    show({
      record: recordWith('NA', { [TERMS]: 'PENDING', [DEPOSIT]: 'PENDING' }),
      state: TAKES_PART,
    });

    const due = slotIn(rowOf('Terms and Conditions'), 'step-due')!;
    expect(due).toHaveTextContent('Due');
    // Without a deadline of its own: when the entry closes, here the start.
    expect(due.querySelector('time')).toHaveAttribute('datetime', at(2));
  });

  test('a step with a deadline is due that long before the start', () => {
    show({ auction: auctionWithStep(DEPOSIT, { deadline: 'PT30M' }) });

    const due = slotIn(rowOf('Security deposit'), 'step-due')!;
    expect(due.querySelector('time')).toHaveAttribute('datetime', at(1.5));
  });

  test('someone who only reads the steps reads the due times too', () => {
    show();

    expect(slotIn(rowOf('Terms and Conditions'), 'step-due')).not.toBeNull();
  });

  test('a completed step names none', () => {
    show({
      record: recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'PENDING' }),
      state: TAKES_PART,
    });

    expect(slotIn(rowOf('Terms and Conditions'), 'step-due')).toBeNull();
    expect(slotIn(rowOf('Security deposit'), 'step-due')).not.toBeNull();
  });

  test('a step that is done names none either while it can still be changed: nothing is due', () => {
    const offline = auctionWithStep(DEPOSIT, { mode: { OFFLINE: 'Offline' } });
    const record = recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'COMPLETED' });

    show({ auction: offline, record, state: { kind: 'READY' } });

    expect(checklistOf(offline, record, NOW).before[1]!.work).toEqual({ how: 'CHANGE' });
    expect(slotIn(rowOf('Security deposit'), 'step-due')).toBeNull();
  });

  test('past its deadline a step says when it passed, and can only be looked at', () => {
    const optional = auctionWithStep(DEPOSIT, { deadline: 'PT30M', mandatory: false });
    const record = recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'PENDING' });

    show({ auction: optional, record, state: TAKES_PART, now: Date.parse(at(1.6)) });

    const row = rowOf('Security deposit');
    expect(slotIn(row, 'step-closed')).toHaveTextContent('The deadline for this step passed at');
    expect(slotIn(row, 'step-closed')!.querySelector('time')).toHaveAttribute('datetime', at(1.5));
    expect(slotIn(row, 'step-due')).toBeNull();
    // It can still be looked at, and no longer done or skipped.
    expect(within(row).getByRole('button')).toHaveAccessibleName('View “Security deposit”');
  });

  test('once the auction can no longer be entered, no step names a due time', () => {
    const live = auctionWith({
      status: { type: { LIVE: 'Live' } },
      schedule: { startTime: at(-1), endTime: at(1) },
      entryClosesAt: at(-1),
    });

    show({
      auction: live,
      record: recordWith('NA', { [TERMS]: 'PENDING' }),
      state: { kind: 'ENTRY_CLOSED', closedAt: at(-1), isSignedIn: true },
    });

    expect(document.querySelector('[data-slot="step-due"]')).toBeNull();
  });
});

describe('a payment that waits for other steps', () => {
  test('names them', () => {
    show({
      record: recordWith('NA', { [TERMS]: 'PENDING', [DEPOSIT]: 'PENDING' }),
      state: TAKES_PART,
    });

    expect(slotIn(rowOf('Security deposit'), 'step-closed')).toHaveTextContent(
      'Complete “Terms and Conditions” before making this payment.',
    );
    // It still says until when it is due.
    expect(slotIn(rowOf('Security deposit'), 'step-due')).not.toBeNull();
  });

  test('names several as a sentence does', () => {
    const auction = auctionWith();
    const FORM = {
      ...auction.workflow![0]!,
      id: 'form',
      name: 'Company details',
      order: 2,
      type: { FORM_STEP: 'Form' },
    };
    const BANK = {
      ...auction.workflow![0]!,
      id: 'bank',
      name: 'Refund account',
      order: 3,
      type: { BANK_DETAIL_FORM_STEP: 'Bank' },
    };
    const deposit = { ...auction.workflow![1]!, order: 4 };
    const three = {
      ...auction,
      workflow: [auction.workflow![0]!, FORM, BANK, deposit],
    } as unknown as Auction;
    const record = recordWith('NA', {
      [TERMS]: 'PENDING',
      form: 'PENDING',
      bank: 'PENDING',
      [DEPOSIT]: 'PENDING',
    });

    show({ auction: three, record, state: TAKES_PART });

    expect(slotIn(rowOf('Security deposit'), 'step-closed')).toHaveTextContent(
      'Complete “Terms and Conditions”, “Company details” and “Refund account” before making this payment.',
    );
  });

  test('says nothing of the kind once they are done', () => {
    show({
      record: recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'PENDING' }),
      state: TAKES_PART,
    });

    expect(slotIn(rowOf('Security deposit'), 'step-closed')).toBeNull();
  });
});

describe('a step the auctioneer did for the person', () => {
  const offline = (rest = {}) => auctionWithStep(DEPOSIT, { mode: { OFFLINE: 'Offline' } }, rest);

  test('entered for them: when, and to check it', () => {
    const record = recordWithProgress(DEPOSIT, {
      state: { COMPLETED: 'Completed' },
      doneOnBehalfAt: at(-1),
    });

    show({ auction: offline(), record, state: { kind: 'READY' } });

    const mark = slotIn(rowOf('Security deposit'), 'step-done-for-you')!;
    expect(mark).toHaveTextContent('Entered by the auctioneer on');
    expect(mark).toHaveTextContent('Please check it.');
    expect(mark.querySelector('time')).toHaveAttribute('datetime', at(-1));
    // It can still be corrected, so nobody is sent to the auctioneer.
    expect(mark).not.toHaveTextContent('Contact the auctioneer');
  });

  test('skipped for them', () => {
    const optional = auctionWithStep(DEPOSIT, { mandatory: false, mode: { OFFLINE: 'Offline' } });
    const record = recordWithProgress(DEPOSIT, {
      state: { SKIPPED: 'Skipped' },
      doneOnBehalfAt: at(-1),
    });

    show({ auction: optional, record, state: { kind: 'READY' } });

    const mark = slotIn(rowOf('Security deposit'), 'step-done-for-you')!;
    expect(mark).toHaveTextContent('Skipped for you by the auctioneer on');
    expect(mark).not.toHaveTextContent('Please check it.');
  });

  test('where it can no longer be corrected, the person is sent to the auctioneer', () => {
    const record = recordWithProgress(DEPOSIT, {
      state: { COMPLETED: 'Completed' },
      doneOnBehalfAt: at(-1),
    });
    const online = auctionWithStep(DEPOSIT, { mode: { ONLINE: 'Online' } });

    show({ auction: online, record, state: { kind: 'READY' } });

    expect(slotIn(rowOf('Security deposit'), 'step-done-for-you')).toHaveTextContent(
      'Contact the auctioneer if something is wrong.',
    );
  });

  test('a step the person did themselves carries no such mark', () => {
    show({
      record: recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'COMPLETED' }),
      state: { kind: 'READY' },
    });

    expect(document.querySelector('[data-slot="step-done-for-you"]')).toBeNull();
  });
});

describe('skipping', () => {
  const optional = () => auctionWithStep(DEPOSIT, { mandatory: false });
  const pending = () => recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'PENDING' });

  test('an optional step still to do can be skipped, by its name', () => {
    show({ auction: optional(), record: pending(), state: TAKES_PART });

    fireEvent.click(screen.getByRole('button', { name: 'Skip “Security deposit”' }));

    expect(onSkip).toHaveBeenCalledWith(DEPOSIT);
    expect(onOpen).not.toHaveBeenCalled();
    expect(skips()).toHaveLength(1);
  });

  test('a mandatory step offers no skip', () => {
    show({ record: pending(), state: TAKES_PART });

    expect(skips()).toHaveLength(0);
  });

  test('someone who only reads the steps is offered none', () => {
    show({ auction: optional() });

    expect(skips()).toHaveLength(0);
  });

  test('while it is being skipped the button says so and cannot be pressed again', () => {
    show({ auction: optional(), record: pending(), state: TAKES_PART, skippingStepId: DEPOSIT });

    const button = screen.getByRole('button', { name: 'Skip “Security deposit”' });
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent('Skipping…');
  });

  test('another step being skipped leaves this one’s button as it is', () => {
    show({ auction: optional(), record: pending(), state: TAKES_PART, skippingStepId: 'another' });

    expect(screen.getByRole('button', { name: 'Skip “Security deposit”' })).toBeEnabled();
  });
});

describe('opening a step', () => {
  const opens = (name: string) =>
    within(rowOf(name))
      .getAllByRole('button')
      .filter((button) => !button.getAttribute('aria-label')?.startsWith('Skip'));

  test('someone who only reads the steps can view each of them', () => {
    show();

    expect(
      screen.getAllByRole('button').map((button) => button.getAttribute('aria-label')),
    ).toEqual(['View “Terms and Conditions”', 'View “Security deposit”', 'View “Winning amount”']);
    fireEvent.click(screen.getByRole('button', { name: 'View “Security deposit”' }));

    expect(onOpen).toHaveBeenCalledWith(DEPOSIT);
  });

  test('a step to do is completed, a rejected one sent again, one that was sent changed', () => {
    const offline = auctionWithStep(DEPOSIT, { mode: { OFFLINE: 'Offline' } });
    const { unmount } = show({
      auction: offline,
      record: recordWith('NA', { [TERMS]: 'PENDING', [DEPOSIT]: 'SUBMITTED' }),
      state: TAKES_PART,
    });
    expect(opens('Terms and Conditions')[0]).toHaveAccessibleName(
      'Complete “Terms and Conditions”',
    );
    expect(opens('Security deposit')[0]).toHaveAccessibleName('Change “Security deposit”');
    unmount();

    show({
      auction: offline,
      record: recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'REJECTED' }),
      state: TAKES_PART,
    });

    expect(opens('Security deposit')[0]).toHaveAccessibleName('Send again “Security deposit”');
    // Accepted terms stay as they are: they can only be read again.
    expect(opens('Terms and Conditions')[0]).toHaveAccessibleName('View “Terms and Conditions”');
  });

  test('only the step to do next stands out', () => {
    show({
      record: recordWith('NA', { [TERMS]: 'PENDING', [DEPOSIT]: 'PENDING' }),
      state: TAKES_PART,
    });

    expect(opens('Terms and Conditions')[0]).toHaveClass('bg-primary');
    expect(opens('Security deposit')[0]).not.toHaveClass('bg-primary');
    expect(opens('Winning amount')[0]).not.toHaveClass('bg-primary');
  });

  test('with nothing left to complete, no step stands out', () => {
    show({
      record: recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'COMPLETED' }),
      state: { kind: 'READY' },
    });

    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(3);
    for (const button of buttons) expect(button).not.toHaveClass('bg-primary');
  });
});

describe('the steps after the auction', () => {
  const awarded = (missed = false, settings = {}) =>
    auctionWith({
      status: { type: { AWARDED: 'Awarded' } },
      schedule: { startTime: at(-3), endTime: at(-2) },
      entryClosesAt: at(-3),
      settings: { currency: 'INR', timeZone: 'Asia/Kolkata', ...settings },
      mySettlements: [{ awardId: 'award', steps: [{ stepId: PRICE, dueAt: at(72), missed }] }],
    });
  const winner = () =>
    recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'COMPLETED', [PRICE]: 'PENDING' });
  const WON: ViewerState = { kind: 'ENDED_AS_WINNER' };

  test('the winner reads them as theirs, each with its state and the due time the backend gives', () => {
    show({ auction: awarded(), record: winner(), state: WON });

    expect(
      screen.getByRole('heading', { name: 'After the auction, for you as the winner' }),
    ).toBeInTheDocument();
    const row = rowOf('Winning amount');
    expect(row).toHaveTextContent('To do');
    expect(slotIn(row, 'step-due')!.querySelector('time')).toHaveAttribute('datetime', at(72));
  });

  test('everyone else reads them as the winner’s, with no state and no due time', () => {
    const other = auctionWith({ status: { type: { AWARDED: 'Awarded' } } });

    show({
      auction: other,
      record: recordWith('NA', { [TERMS]: 'COMPLETED' }),
      state: { kind: 'ENDED' },
    });

    expect(
      screen.getByRole('heading', { name: 'After the auction, for the winner' }),
    ).toBeInTheDocument();
    expect(rowOf('Winning amount')).not.toHaveAttribute('data-state');
    expect(slotIn(rowOf('Winning amount'), 'step-due')).toBeNull();
  });

  test('a missed step says that the auctioneer now decides', () => {
    show({ auction: awarded(true), record: winner(), state: WON });

    const closed = slotIn(rowOf('Winning amount'), 'step-closed')!;
    expect(closed).toHaveTextContent('Deadline missed.');
    expect(closed).toHaveTextContent('The auctioneer now decides');
    expect(slotIn(rowOf('Winning amount'), 'step-due')).toBeNull();
  });

  test.each([
    ['END_AUCTION', 'If the winner misses a deadline, the auction ends and nobody is awarded.'],
    ['AWAIT_DECISION', 'If the winner misses a deadline, the auctioneer decides'],
  ])('what a missed deadline does is said from the start (%s)', (action, text) => {
    const { container } = show({
      auction: auctionWith({
        settings: {
          currency: 'INR',
          timeZone: 'Asia/Kolkata',
          missedDeadlineAction: { [action]: action },
        },
      }),
    });

    expect(container).toHaveTextContent(text);
  });
});
