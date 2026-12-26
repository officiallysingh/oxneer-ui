/** @jest-environment node */
import {
  ApiProblem,
  type Auction,
  type BankAccountOfUser,
  type Participant,
  type Step,
  type StoredFile,
} from '@oxneer/api';

import {
  chequeGoneTextOf,
  chequeWarningOf,
  dueAfterAwardText,
  partProblemOf,
  fileNoteOf,
  historyLinesOf,
  idsNamedIn,
  stepDetailsOf,
  submittedFileIdsOf,
  type StepDetail,
} from '../participant-detail';
import helped from './fixtures/participant-helped.json';
import rejected from './fixtures/participant-rejected.json';
import worked from './fixtures/participant-worked.json';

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
