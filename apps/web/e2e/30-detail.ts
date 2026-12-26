/**
 * An auction whose participants worked on every kind of step, for the journeys of a
 * participant's detail and of what the auctioneer does to a step (T30-09 to T30-11). Made
 * through the API, as the people themselves would.
 */
import {
  addOwnBankAccount,
  addStep,
  isApiProblem,
  listAuctionSteps,
  listBanks,
  listOwnBankAccounts,
  listParticipants,
  nameOf,
  publishAuction,
  uploadFile,
  type WorkflowStepInput,
} from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';

import { acceptTerms, joinAuction } from './30-people';
import { ONE_DOT_PNG } from './support/pictures';
import type { Seed, SeededAuction, SeededUser } from './support/seed';
import { seedParticipant } from './support/seed/users';
import type { ApiSession } from './support/session';

export const FORM_STEP_NAME = 'Bidder profile';
export const DEPOSIT_STEP_NAME = 'Earnest money deposit';
export const BANK_STEP_NAME = 'Refund account';
export const COMPANY = 'Acme Traders';
export const EMPLOYEES = 40;
export const DEPOSIT_REFERENCE = 'UTR 402911837465';
export const RECEIPT_NAME = 'deposit-receipt.png';
export const CERTIFICATE_NAME = 'registration-certificate.png';
export const HELPED_REFERENCE = 'Cash receipt 118';
export const REJECTED_BECAUSE = 'The company name does not match the registration';

const MANAGED_TYPES = '/api/v1/meta-data/managed-types';

export interface StepIds {
  terms: string;
  form: string;
  bank: string;
  deposit: string;
}

export interface WorkedParticipant {
  user: SeededUser;
  /** The id of their record in the auction: what the detail's address names. */
  participantId: string;
}

export interface AuctionWithWorkedSteps {
  /** PUBLISHED, public, starting in an hour: the terms, a form to approve, a refund account, a deposit. */
  auction: SeededAuction;
  auctioneer: SeededUser;
  steps: StepIds;
  /** The form's type, whose first revision the step asks for. */
  formTypeId: string;
  /**
   * Did every step: accepted the terms, answered the form with a file (the auctioneer approved
   * it), gave a refund account, reported the deposit with a receipt (it waits for the auctioneer).
   */
  worked: WorkedParticipant;
  /** Accepted the terms and answered the form, which waits for the auctioneer. */
  waiting: WorkedParticipant;
  /** Accepted the terms and answered the form, which the auctioneer rejected with `REJECTED_BECAUSE`. */
  rejected: WorkedParticipant;
  /** Accepted the terms; the auctioneer filled in the form and recorded the deposit for them. */
  helped: WorkedParticipant;
  /** Joined and did nothing. */
  idle: WorkedParticipant;
}

/** A form with a text, a number and a file, as an administrator makes one under Metadata. */
async function seedProfileForm(administrator: ApiSession): Promise<string> {
  const name = `Bidder profile ${uniqueName('form')}`;
  const made = await administrator.api.POST(MANAGED_TYPES, {
    body: {
      name,
      description: `Who is bidding: ${name}`,
      type: 'FORM',
      properties: [
        { name: 'company', label: 'Company', dataType: 'STRING' },
        { name: 'employees', label: 'Employees', dataType: 'INTEGER' },
        { name: 'certificate', label: 'Registration certificate', dataType: 'FILE' },
      ],
    },
  });
  const id = made.data?.id;
  if (!id) throw new Error('The form type was made without an id.');
  return id;
}

function stepsToAdd(formTypeId: string): WorkflowStepInput[] {
  return [
    {
      type: 'PARTICIPATION_FORM_STEP',
      name: FORM_STEP_NAME,
      mandatory: true,
      typeId: formTypeId,
      revision: 1,
      manualApproval: true,
    },
    // A refund account can be asked for before or after the auction, so this step names its phase.
    { type: 'BANK_DETAIL_FORM_STEP', name: BANK_STEP_NAME, mandatory: false, phase: 'PRE_AUCTION' },
    {
      type: 'PRE_AUCTION_PAYMENT_STEP',
      name: DEPOSIT_STEP_NAME,
      mandatory: true,
      deadline: 'PT10M',
      mode: 'OFFLINE',
      heads: [
        {
          name: 'EMD',
          description: 'Earnest money deposit',
          value: 5,
          type: 'DEPOSIT',
          basis: 'PERCENTAGE_OF_PRICE',
          refundTerms: {
            noAward: 'REFUNDABLE',
            settlement: 'REFUNDABLE',
            unfulfilment: 'NON_REFUNDABLE',
          },
        },
      ],
    },
  ];
}

function pictureNamed(name: string): File {
  const bytes = Buffer.from(ONE_DOT_PNG.split(',')[1] ?? '', 'base64');
  return new File([bytes], name, { type: 'image/png' });
}

/** Uploads a file for one of the caller's own steps and answers its id. */
async function uploadForOwnStep(
  participant: ApiSession,
  auctionId: string,
  stepId: string,
  fileName: string,
): Promise<string> {
  const place = {
    address: `/api/v1/auctions/${auctionId}/participants/me/workflow/${stepId}/blobs`,
  };
  const { id } = await uploadFile(participant.api, place, pictureNamed(fileName));
  if (!id) throw new Error(`The upload of ${fileName} answered no id.`);
  return id;
}

async function completeOwnStep(
  participant: ApiSession,
  auctionId: string,
  body: Record<string, unknown>,
): Promise<void> {
  await participant.api.POST('/api/v1/auctions/{id}/participants/me/workflow', {
    params: { path: { id: auctionId } },
    body: body as never,
  });
}

/** Answers the participation form as the participant: it then waits for the auctioneer. */
export async function answerForm(
  person: SeededUser,
  auctionId: string,
  stepId: string,
  company: string,
) {
  const certificate = await uploadForOwnStep(person.session, auctionId, stepId, CERTIFICATE_NAME);
  await completeOwnStep(person.session, auctionId, {
    id: stepId,
    type: 'PARTICIPATION_FORM_STEP',
    answers: { company, employees: EMPLOYEES, certificate },
  });
}

async function giveRefundAccount(person: SeededUser, auctionId: string, stepId: string) {
  const [bank] = await listBanks(person.session.api);
  if (!bank) throw new Error('The backend lists no bank.');
  await addOwnBankAccount(person.session.api, {
    bank: bank.id,
    ifscCode: `${bank.ifscPrefix}0001234`,
    accountNo: '50100012341234',
    cancelCheck: ONE_DOT_PNG,
    primary: true,
  });
  const [account] = await listOwnBankAccounts(person.session.api);
  if (!account) throw new Error('The bank account was not saved.');
  await completeOwnStep(person.session, auctionId, {
    id: stepId,
    type: 'BANK_DETAIL_FORM_STEP',
    bankDetailId: account.id,
  });
}

async function reportDepositWithReceipt(person: SeededUser, auctionId: string, stepId: string) {
  const receipt = await uploadForOwnStep(person.session, auctionId, stepId, RECEIPT_NAME);
  await completeOwnStep(person.session, auctionId, {
    id: stepId,
    type: 'PRE_AUCTION_PAYMENT_STEP',
    reference: DEPOSIT_REFERENCE,
    paidAt: new Date(Date.now() - 60_000).toISOString(),
    receiptBlobIds: [receipt],
  });
}

function person(firstName: string): Promise<SeededUser> {
  return seedParticipant({ namePrefix: 'e2e_worked', firstName, lastName: 'Bidder' });
}

export async function auctionWithWorkedSteps(
  seed: Seed,
  administrator: ApiSession,
): Promise<AuctionWithWorkedSteps> {
  const [auctioneer, auction, formTypeId, worked, waiting, rejected, helped, idle] =
    await Promise.all([
      seed.auctioneer(),
      seed.auction('SCHEDULED'),
      seedProfileForm(administrator),
      person('Wanda'),
      person('Wahid'),
      person('Rehan'),
      person('Hema'),
      person('Ila'),
    ]);
  const { api } = auctioneer.session;
  for (const step of stepsToAdd(formTypeId)) {
    await addStep(api, auction.id, step).catch((problem: unknown) => {
      // A refused step says at which property: without it the fixture's failure names nothing.
      const said = isApiProblem(problem) ? JSON.stringify(problem.violations) : String(problem);
      throw new Error(`The step ${step.type} was refused: ${said}`);
    });
  }
  // The deposit is due before the start, so the entry closes with it: publishing takes no choice.
  await publishAuction(api, auction.id);

  const listed = await listAuctionSteps(api, auction.id);
  const idOf = (type: string) => {
    const id = listed.find((step) => nameOf(step.type) === type)?.id;
    if (!id) throw new Error(`The auction has no ${type}.`);
    return id;
  };
  const steps: StepIds = {
    terms: idOf('TNC_FORM_STEP'),
    form: idOf('PARTICIPATION_FORM_STEP'),
    bank: idOf('BANK_DETAIL_FORM_STEP'),
    deposit: idOf('PRE_AUCTION_PAYMENT_STEP'),
  };

  const everyone = [worked, waiting, rejected, helped, idle];
  await Promise.all(everyone.map((one) => joinAuction(one.session, auction.id)));
  await Promise.all(
    [worked, waiting, rejected, helped].map((one) =>
      acceptTerms(one.session, auction.id, steps.terms),
    ),
  );
  const found = await listParticipants(api, auction.id, { size: 50 });
  const recordOf = (user: SeededUser): WorkedParticipant => {
    const participantId = found.content.find((one) => one.username === user.username)?.id;
    if (!participantId) throw new Error(`${user.username} is not among the participants.`);
    return { user, participantId };
  };
  const records = {
    worked: recordOf(worked),
    waiting: recordOf(waiting),
    rejected: recordOf(rejected),
    helped: recordOf(helped),
    idle: recordOf(idle),
  };
  const stepOf = (record: WorkedParticipant, stepId: string) => ({
    params: { path: { id: auction.id, participantId: record.participantId, stepId } },
  });

  // A payment is taken only once the mandatory form before it is approved.
  await answerForm(worked, auction.id, steps.form, COMPANY);
  await api.POST(
    '/api/v1/auctions/{id}/participants/{participantId}/workflow/{stepId}/confirm',
    stepOf(records.worked, steps.form),
  );
  await giveRefundAccount(worked, auction.id, steps.bank);
  await reportDepositWithReceipt(worked, auction.id, steps.deposit);

  await answerForm(waiting, auction.id, steps.form, 'Wahid and Sons');

  await answerForm(rejected, auction.id, steps.form, 'Acme');
  await api.POST('/api/v1/auctions/{id}/participants/{participantId}/workflow/{stepId}/reject', {
    ...stepOf(records.rejected, steps.form),
    body: { reason: REJECTED_BECAUSE },
  });

  // For Hema the auctioneer fills in the form she handed in on paper and records her deposit.
  const forHema = {
    params: { path: { id: auction.id, participantId: records.helped.participantId } },
  };
  await api.POST('/api/v1/auctions/{id}/participants/{participantId}/workflow', {
    ...forHema,
    body: {
      id: steps.form,
      type: 'PARTICIPATION_FORM_STEP',
      answers: { company: 'Hema Handlooms', employees: 12 },
    },
  });
  await api.POST('/api/v1/auctions/{id}/participants/{participantId}/workflow', {
    ...forHema,
    body: {
      id: steps.deposit,
      type: 'PRE_AUCTION_PAYMENT_STEP',
      reference: HELPED_REFERENCE,
      paidAt: new Date(Date.now() - 120_000).toISOString(),
      receiptBlobIds: [],
    },
  });

  return {
    auction: { ...auction, status: 'PUBLISHED' },
    auctioneer,
    steps,
    formTypeId,
    ...records,
  };
}
