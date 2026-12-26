/** @jest-environment node */
import {
  ApiProblem,
  type Auction,
  type BankAccountOfUser,
  type Participant,
  type Step,
  type StoredFile,
  type AuctionResult,
} from '@oxneer/api';

import {
  chequeGoneTextOf,
  chequeWarningOf,
  dueAfterAwardText,
  partProblemOf,
  fileNoteOf,
  historyLinesOf,
  idsNamedIn,
  missedStepsOf,
  namedStepNotFoundText,
  settlementReadInterval,
  settlementStepsOf,
  stepDetailsOf,
  submittedFileIdsOf,
  type StepDetail,
} from '../participant-detail';
import helped from './fixtures/participant-helped.json';
import rejected from './fixtures/participant-rejected.json';
import winner from './fixtures/participant-winner.json';
import worked from './fixtures/participant-worked.json';
import resultAwarded from './fixtures/result-awarded.json';
import resultMissed from './fixtures/result-missed.json';

const START = '2026-12-26T15:23:00+05:30';

const AUCTION = {
  id: 'a1',
  status: { type: { PUBLISHED: 'Published' } },
  schedule: { startTime: START },
  entryClosesAt: '2026-12-26T15:13:00+05:30',
} as unknown as Auction;

/** The auction's steps as its setup has them, by the ids of the recorded participant. */
const STEPS = [
  {
    id: '6b2f8084847646b18de59528',
    name: 'Terms and Conditions',
    type: 'TNC_FORM_STEP',
    mandatory: true,
    participantOnly: true,
  },
  {
    id: '6b2f8084847646b18de5952c',
    name: 'Bidder profile',
    type: 'PARTICIPATION_FORM_STEP',
    mandatory: true,
  },
  {
    id: '6b2f8084847646b18de5952f',
    name: 'Refund account',
    type: 'BANK_DETAIL_FORM_STEP',
    mandatory: false,
  },
  {
    id: '6b2f8084847646b18de59532',
    name: 'Earnest money deposit',
    type: 'PRE_AUCTION_PAYMENT_STEP',
    mandatory: true,
    deadline: 'PT10M',
  },
].map((step) => ({
  ...step,
  type: { [step.type]: step.type },
  phase: { PRE_AUCTION: 'Pre Auction' },
})) as unknown as Step[];

const asParticipant = (recorded: unknown) => recorded as Participant;
/** `'unread'`: the viewer may not read the setup, or it has not arrived. */
const detailsOf = (recorded: unknown, steps: Step[] | 'unread' = STEPS) =>
  stepDetailsOf(asParticipant(recorded), steps === 'unread' ? undefined : steps, AUCTION);
const named = (details: StepDetail[], name: string) => {
  const found = details.find((detail) => detail.name === name);
  if (!found) throw new Error(`No step "${name}".`);
  return found;
};

describe('stepDetailsOf', () => {
  it('answers each step opened for the participant, in the backend’s order, by its name in the setup', () => {
    const details = detailsOf(worked);

    expect(details.map((detail) => `${detail.name}: ${detail.state}`)).toEqual([
      'Terms and Conditions: COMPLETED',
      'Bidder profile: COMPLETED',
      'Refund account: COMPLETED',
      'Earnest money deposit: SUBMITTED',
    ]);
    expect(details.map((detail) => detail.mandatory)).toEqual([true, true, false, true]);
    expect(details.every((detail) => detail.phase === 'PRE_AUCTION')).toBe(true);
  });

  it('names a step by its kind where the viewer may not read the setup, and then knows neither whether it must be done nor by when', () => {
    const details = detailsOf(worked, 'unread');

    expect(details.map((detail) => detail.name)).toEqual([
      'Terms and conditions',
      'Participation form',
      'Refund account',
      'Payment before the auction',
    ]);
    expect(details.every((detail) => detail.mandatory === null && detail.due === null)).toBe(true);
  });

  it('says by when a step before the auction is due: the start less its deadline, else the entry’s close', () => {
    const details = detailsOf(worked);

    expect(named(details, 'Earnest money deposit').due).toEqual({
      kind: 'at',
      at: Date.parse('2026-12-26T15:13:00+05:30'),
    });
    expect(named(details, 'Bidder profile').due).toEqual({
      kind: 'entry',
      at: Date.parse('2026-12-26T15:13:00+05:30'),
    });
  });

  it('counts the deadline of a winner’s step from the award', () => {
    const winner = {
      ...worked,
      stepProgress: [{ ...worked.stepProgress[3], stepId: 'post', awardId: 'award-1' }],
    };
    const steps = [
      {
        id: 'post',
        name: 'Balance payment',
        type: { POST_AUCTION_PAYMENT_STEP: 'x' },
        phase: { POST_AUCTION: 'x' },
        mandatory: true,
        deadline: 'P3D',
      },
    ] as unknown as Step[];

    const [balance] = detailsOf(winner, steps);

    expect(balance).toMatchObject({ phase: 'POST_AUCTION', awardId: 'award-1' });
    expect(balance?.due).toEqual({ kind: 'after-award', within: 'P3D' });
  });

  it('knows a winner’s step by its award also without the setup', () => {
    const winner = { ...worked, stepProgress: [{ ...worked.stepProgress[3], awardId: 'award-1' }] };

    expect(detailsOf(winner, 'unread')[0]?.phase).toBe('POST_AUCTION');
  });

  it('says which steps have a form to read and which take files', () => {
    const details = detailsOf(worked);

    expect(details.map((detail) => [detail.hasForm, detail.takesFiles])).toEqual([
      [false, false],
      [true, true],
      [false, false],
      [false, true],
    ]);
  });

  it('carries what was given, the reason of a rejection, and since when a step is the auctioneer’s work', () => {
    expect(named(detailsOf(worked), 'Earnest money deposit').evidence).toMatchObject({
      type: 'OFFLINE_PAYMENT',
      reference: 'UTR 402911837465',
    });
    expect(named(detailsOf(rejected), 'Bidder profile')).toMatchObject({
      state: 'REJECTED',
      rejectionReason: 'The company name does not match the registration',
    });
    const forHema = detailsOf(helped);
    expect(named(forHema, 'Bidder profile').doneForThemAt).toBe('2026-12-26T14:23:24.823+05:30');
    expect(named(forHema, 'Terms and Conditions').doneForThemAt).toBeNull();
  });

  it('marks the terms as the participant’s own: nobody accepts them in their place', () => {
    const details = detailsOf(worked);

    expect(named(details, 'Terms and Conditions').participantOnly).toBe(true);
    expect(named(details, 'Bidder profile').participantOnly).toBe(false);
  });

  it('is empty for someone no step was opened for', () => {
    expect(detailsOf({ ...worked, stepProgress: null })).toEqual([]);
  });
});

describe('a winner’s steps, by the result', () => {
  const AWARDED = { ...AUCTION, status: { type: { AWARDED: 'Awarded' } } } as unknown as Auction;
  const WINNER = asParticipant(winner);
  const asResult = (recorded: unknown) => recorded as AuctionResult;
  const stepOf = (recorded: unknown) =>
    stepDetailsOf(
      WINNER,
      undefined,
      AWARDED,
      settlementStepsOf(asResult(recorded), WINNER.id!),
    )[0]!;

  it('picks the steps of this participant’s awards, and none for who won nothing', () => {
    expect(settlementStepsOf(asResult(resultMissed), WINNER.id!)).toHaveLength(1);
    expect(settlementStepsOf(asResult(resultMissed), 'someone-else')).toEqual([]);
    expect(settlementStepsOf(undefined, WINNER.id!)).toEqual([]);
  });

  it('is due at the instant the result gives, counted from the award', () => {
    expect(stepOf(resultAwarded).due).toEqual({
      kind: 'at',
      at: Date.parse('2026-12-26T15:05:18.365+05:30'),
    });
  });

  it('is missed when the backend says so, never by this device’s clock', () => {
    expect(stepOf(resultAwarded).missed).toBe(false);
    expect(stepOf(resultMissed).missed).toBe(true);
  });

  it('is named and mandatory as the result says where the setup can’t be read', () => {
    expect(stepOf(resultMissed)).toMatchObject({ name: 'Winning amount', mandatory: true });
  });

  it('is not missed and named by its kind where the result was not read', () => {
    const [step] = stepDetailsOf(WINNER, undefined, AWARDED);

    expect(step).toMatchObject({
      name: 'Payment after the auction',
      mandatory: null,
      missed: false,
      due: null,
    });
  });

  describe('when the result is read again', () => {
    const DUE = Date.parse('2026-12-26T15:05:18.365+05:30');
    const SLOWLY = 30_000;

    it('is just after the deadline of a step that is still to do', () => {
      const interval = settlementReadInterval(asResult(resultAwarded), DUE - 5_000, SLOWLY);

      expect(interval).toBe(6_000);
    });

    it('is slowly while the next deadline is far', () => {
      const interval = settlementReadInterval(asResult(resultAwarded), DUE - 3_600_000, SLOWLY);

      expect(interval).toBe(SLOWLY);
    });

    it('is slowly once the step is missed, and before anything was read', () => {
      expect(settlementReadInterval(asResult(resultMissed), DUE + 5_000, SLOWLY)).toBe(SLOWLY);
      expect(settlementReadInterval(undefined, DUE, SLOWLY)).toBe(SLOWLY);
    });

    it('is slowly for a deadline that passed without the backend calling the step missed', () => {
      expect(settlementReadInterval(asResult(resultAwarded), DUE + 60_000, SLOWLY)).toBe(SLOWLY);
    });
  });
});

describe('namedStepNotFoundText', () => {
  const steps = [{ stepId: 's1' }, { stepId: 's2' }] as StepDetail[];

  it('is nothing for a step of the participant, and where the address names none', () => {
    expect(namedStepNotFoundText(steps, 's2', 'Asha Rao')).toBeNull();
    expect(namedStepNotFoundText(steps, null, 'Asha Rao')).toBeNull();
  });

  it('says that the step the address names is not one of theirs', () => {
    expect(namedStepNotFoundText(steps, 'gone', 'Asha Rao')).toBe(
      'The step this address names is not one of Asha Rao’s steps. Their steps are shown as they stand.',
    );
  });
});

describe('missedStepsOf', () => {
  const asResult = (recorded: unknown) => recorded as AuctionResult;

  it('names each step the backend calls missed, with whose it is', () => {
    expect(missedStepsOf(asResult(resultMissed))).toEqual([
      {
        participantId: '6b2f8a3a847646b18de606ba',
        stepId: '6b2f8a3a847646b18de606aa',
        name: 'Winning amount',
      },
    ]);
  });

  it('names none while every step is in time, and before the result was read', () => {
    expect(missedStepsOf(asResult(resultAwarded))).toEqual([]);
    expect(missedStepsOf(undefined)).toEqual([]);
  });
});

describe('historyLinesOf', () => {
  it('says each change with who made it, the oldest first', () => {
    const form = worked.stepProgress[1];

    expect(historyLinesOf(form as never).map((line) => `${line.what} by ${line.by}`)).toEqual([
      'Opened by e2e_worked.zmytxzdh',
      'Submitted by e2e_worked.zmytxzdh',
      'Confirmed by e2e_auctioneer.kzpcrmfj',
    ]);
  });

  it('says what the auctioneer did in the participant’s place', () => {
    const lines = historyLinesOf(helped.stepProgress[1] as never);

    expect(lines.at(-1)).toMatchObject({ what: 'Completed for the participant' });
  });

  it('carries the reason of a rejection with its line', () => {
    const lines = historyLinesOf(rejected.stepProgress[1] as never);

    expect(lines.at(-1)).toMatchObject({
      what: 'Rejected',
      reason: 'The company name does not match the registration',
    });
  });

  it('words a change and a skip in the participant’s place, and money that came late or twice', () => {
    const change = (action: string, onBehalf = false) => ({
      action: { [action]: action },
      to: { COMPLETED: 'Completed' },
      actedAt: '2026-12-01T10:00:00Z',
      actor: 'someone',
      onBehalf,
    });
    const progress = {
      history: [
        change('CHANGED', true),
        change('SKIPPED', true),
        change('CHANGED'),
        change('SKIPPED'),
        change('LATE_PAYMENT_RECEIVED'),
        change('DUPLICATE_PAYMENT_RECEIVED'),
        change('LATE_PAYMENT_DECLINED'),
      ],
    };

    expect(historyLinesOf(progress as never).map((line) => line.what)).toEqual([
      'Changed for the participant',
      'Skipped for the participant',
      'Changed',
      'Skipped',
      'An online payment arrived after the deadline',
      'A second online payment arrived',
      'The online payment was declined: to be refunded',
    ]);
  });
});

describe('the files of a step', () => {
  it('reads from a payment’s evidence which receipts were submitted', () => {
    const deposit = named(detailsOf(worked), 'Earnest money deposit');

    expect(submittedFileIdsOf(deposit, undefined)).toEqual(['6b2f8084847646b18de5955c']);
  });

  it('counts a receipt an earlier report named and a later one replaced: the backend keeps it for good', () => {
    const offline = (receipts: string[]) => ({ type: 'OFFLINE_PAYMENT', receipts });
    const reportedTwice = {
      id: 'p1',
      stepProgress: [
        {
          stepId: '6b2f8084847646b18de59532',
          stepType: { PRE_AUCTION_PAYMENT_STEP: 'Payment' },
          state: { SUBMITTED: 'Submitted' },
          evidence: offline(['receipt-a']),
          history: [
            { action: { SUBMITTED: 'Submitted' }, evidence: offline(['receipt-a', 'receipt-b']) },
            { action: { CHANGED: 'Changed' }, evidence: offline(['receipt-a']) },
          ],
        },
      ],
    };
    const deposit = named(detailsOf(reportedTwice), 'Earnest money deposit');

    expect(submittedFileIdsOf(deposit, undefined)).toEqual(['receipt-a', 'receipt-b']);
  });

  it('does not know which files of a form were submitted while its answers are not read', () => {
    const form = named(detailsOf(worked), 'Bidder profile');

    expect(submittedFileIdsOf(form, undefined)).toBeNull();
    expect(submittedFileIdsOf(form, {})).toEqual([]);
  });

  it('calls no file "not submitted" while that is not known', () => {
    const file = { id: 'f1', owner: 'asha', uploadedAt: '2026-12-18T11:30:00+05:30' } as StoredFile;

    expect(fileNoteOf(file, null, 'Asia/Kolkata')).toBe(
      'Uploaded by asha on 18 Dec 2026, 11:30 AM IST',
    );
  });

  it('reads from a form’s answers which files they name, however deep', () => {
    const form = named(detailsOf(worked), 'Bidder profile');
    const answers = {
      company: 'Acme',
      certificate: 'file-1',
      papers: [{ scan: 'file-2' }],
      size: 4,
    };

    expect(idsNamedIn(answers)).toEqual(['Acme', 'file-1', 'file-2']);
    expect(submittedFileIdsOf(form, answers)).toContain('file-2');
  });

  it('says who uploaded a file and when, and that one no submission names is not submitted', () => {
    const file = {
      id: 'f1',
      owner: 'asha',
      uploadedAt: '2026-12-18T11:30:00+05:30',
    } as StoredFile;

    expect(fileNoteOf(file, ['f1'], 'Asia/Kolkata')).toBe(
      'Uploaded by asha on 18 Dec 2026, 11:30 AM IST',
    );
    expect(fileNoteOf(file, [], 'Asia/Kolkata')).toBe(
      'Uploaded by asha on 18 Dec 2026, 11:30 AM IST · not submitted',
    );
    expect(fileNoteOf({ id: 'f2' } as StoredFile, ['f2'], 'Asia/Kolkata')).toBeNull();
  });
});

describe('the cancelled cheque', () => {
  const given = {
    id: 'b1',
    bankName: 'HDFC Bank',
    ifscCode: 'HDFC0001234',
    accountNo: '50100012341234',
  };
  const inProfile = (more: Partial<BankAccountOfUser>) =>
    ({ ...given, cancelCheckUrl: '/cheque', ...more }) as unknown as BankAccountOfUser;
  const notFound = (code: string) =>
    new ApiProblem({ status: 404, code, title: 'Not Found', detail: 'Not found', violations: [] });

  it('needs no warning while the profile’s account is the one that was given', () => {
    expect(chequeWarningOf(given, inProfile({}))).toBeNull();
  });

  it('warns when the account number or the IFSC was changed in the profile since', () => {
    expect(chequeWarningOf(given, inProfile({ accountNo: '999' }))).toContain(
      'has changed this account in their profile since',
    );
    expect(chequeWarningOf(given, inProfile({ ifscCode: 'HDFC0009999' }))).not.toBeNull();
  });

  it('says that a deleted account has no cheque any more, and that the copy stands', () => {
    expect(chequeGoneTextOf(notFound('bank-detail-not-found'))).toContain(
      'has deleted this account from their profile',
    );
  });

  it('says that the cheque of a user the viewer may not manage is not available', () => {
    expect(chequeGoneTextOf(notFound('user-not-found'))).toBe(
      'The cheque of this account is not available to you.',
    );
  });

  it('leaves any other failure to be read again', () => {
    expect(chequeGoneTextOf(new Error('offline'))).toBeNull();
    expect(
      chequeGoneTextOf(
        new ApiProblem({ status: 500, code: 'x', title: 'x', detail: 'x', violations: [] }),
      ),
    ).toBeNull();
  });
});

describe('a part that could not be read', () => {
  const answered = (status: number) =>
    new ApiProblem({ status, code: 'x', title: 'x', detail: 'x', violations: [] });

  it('says that the viewer may not read it, and does not offer to try again', () => {
    expect(partProblemOf(answered(403), 'answers')).toEqual({
      text: 'You may not read the answers.',
      canRetry: false,
    });
  });

  it('says that what is gone is gone', () => {
    expect(partProblemOf(answered(404), 'files')).toEqual({
      text: 'The files are no longer there.',
      canRetry: false,
    });
  });

  it('offers to read again after any other failure', () => {
    expect(partProblemOf(answered(500), 'files').canRetry).toBe(true);
    expect(partProblemOf(new Error('offline'), 'files')).toEqual({
      text: 'The files could not be read.',
      canRetry: true,
    });
  });
});

describe('dueAfterAwardText', () => {
  it('says the deadline of a winner’s step in words', () => {
    expect(dueAfterAwardText('P3D')).toBe('Due within 3 days of the award');
    expect(dueAfterAwardText('PT72H')).toBe('Due within 3 days of the award');
  });
});
