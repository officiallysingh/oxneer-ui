/**
 * What a participant gave on their steps, as the people who run the auction read it: the
 * progress with its evidence and history, a form's answers, a step's files and the refund
 * account, against the answers recorded from the backend.
 */
import { deleteFile, listFiles } from '../../files';
import { isApiProblem, type ApiProblem } from '../../problem';
import { nameOf } from '../../wire';
import { filesOfParticipantStep, getBankAccountOf, getStepFormAnswers } from '../participant-steps';
import { getParticipant } from '../participants';
import { adminClientAnswering } from './recorded';

const AUCTION = '6b2f8084847646b18de5951c';
const PARTICIPANT = '6b2f8084847646b18de59541';
const FORM_STEP = '6b2f8084847646b18de5952c';
const DEPOSIT_STEP = '6b2f8084847646b18de59532';
const RECEIPT = '6b2f8a3c847646b18de60724';
const ONE = `/api/v1/auctions/${AUCTION}/participants/${PARTICIPANT}`;

async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const refusal: unknown = await call.then(
    () => null,
    (problem: unknown) => problem,
  );
  if (!isApiProblem(refusal)) throw new Error('The call was not refused.');
  return refusal;
}

describe('a participant’s progress', () => {
  test('names for every step what was given, and every change with who made it', async () => {
    const { api } = adminClientAnswering('participant-200-worked.json');

    const participant = await getParticipant(api, AUCTION, PARTICIPANT);

    const progress = participant.stepProgress ?? [];
    expect(progress.map((step) => `${nameOf(step.stepType)} ${nameOf(step.state)}`)).toEqual([
      'TNC_FORM_STEP COMPLETED',
      'PARTICIPATION_FORM_STEP COMPLETED',
      'BANK_DETAIL_FORM_STEP COMPLETED',
      'PRE_AUCTION_PAYMENT_STEP SUBMITTED',
    ]);
    expect(progress.map((step) => step.evidence?.type)).toEqual([
      'TERMS_ACCEPTED',
      'FORM_ANSWERS',
      'BANK_DETAIL_GIVEN',
      'OFFLINE_PAYMENT',
    ]);
    const [, form, , deposit] = progress;
    expect(form?.history.map((change) => nameOf(change.action))).toEqual([
      'OPENED',
      'SUBMITTED',
      'CONFIRMED',
    ]);
    expect(deposit?.evidence).toMatchObject({ reference: 'UTR 402911837465' });
    // The refund account as it was given at the step: a copy, not the profile's.
    expect(participant.bankDetail).toMatchObject({
      ifscCode: 'AUBL0001234',
      accountNo: '50100012341234',
    });
  });

  test('says since when a step stands as the auctioneer’s work for the participant', async () => {
    const { api } = adminClientAnswering('participant-200-helped.json');

    const participant = await getParticipant(api, AUCTION, PARTICIPANT);

    const [terms, form] = participant.stepProgress ?? [];
    expect(terms?.doneOnBehalfAt).toBeUndefined();
    expect(form?.doneOnBehalfAt).toBeTruthy();
    expect(form?.history.at(-1)).toMatchObject({ onBehalf: true });
  });

  test('carries the reason of a rejection', async () => {
    const { api } = adminClientAnswering('participant-200-rejected.json');

    const participant = await getParticipant(api, AUCTION, PARTICIPANT);

    const form = participant.stepProgress?.[1];
    expect(form && nameOf(form.state)).toBe('REJECTED');
    expect(form?.rejectionReason).toBe('The company name does not match the registration');
    expect(form?.history.at(-1)?.reason).toBe(form?.rejectionReason);
  });
});

describe('the answers of a form step', () => {
  test('come with the form’s type and revision, the values by property name', async () => {
    const { api, backend } = adminClientAnswering('step-form-200.json');

    const answers = await getStepFormAnswers(api, AUCTION, PARTICIPANT, FORM_STEP);

    expect(backend.onlyCall.path).toBe(`${ONE}/workflow/${FORM_STEP}/form`);
    expect(answers.revision).toBe(1);
    expect(answers.typeId).toBeTruthy();
    expect(answers.values).toMatchObject({ company: 'Acme Traders', employees: 40 });
    // A file is answered by its id, read at the step's own address.
    expect(typeof answers.values?.certificate).toBe('string');
  });

  test('are empty before the first answer', async () => {
    const { api } = adminClientAnswering('step-form-200-unanswered.json');

    const answers = await getStepFormAnswers(api, AUCTION, PARTICIPANT, FORM_STEP);

    expect(answers.values).toEqual({});
  });

  test('are refused for a step that asks for no form, and for a step the participant does not have', async () => {
    const noForm = adminClientAnswering('step-form-409-no-form.json');
    const noStep = adminClientAnswering('step-form-404-step.json');

    expect(
      await refusalOf(getStepFormAnswers(noForm.api, AUCTION, PARTICIPANT, FORM_STEP)),
    ).toMatchObject({ status: 409, code: 'step-has-no-form' });
    expect(
      await refusalOf(getStepFormAnswers(noStep.api, AUCTION, PARTICIPANT, FORM_STEP)),
    ).toMatchObject({ status: 404, code: 'workflow-step-not-found' });
  });
});

describe('the files of a participant’s step', () => {
  test('are listed at the step’s own address, each with who uploaded it and when', async () => {
    const { api, backend } = adminClientAnswering('step-files-200-receipts.json');
    const place = filesOfParticipantStep(AUCTION, PARTICIPANT, DEPOSIT_STEP);

    const files = await listFiles(api, place);

    expect(backend.onlyCall.path).toBe(`${ONE}/workflow/${DEPOSIT_STEP}/blobs`);
    expect(files).toHaveLength(1);
    expect(files[0]).toMatchObject({
      fileName: 'deposit-receipt.png',
      classifier: 'PAYMENT_RECEIPT',
      partId: DEPOSIT_STEP,
    });
    expect(files[0]?.owner).toBeTruthy();
    expect(files[0]?.uploadedAt).toBeTruthy();
  });

  test('are none for a step nothing was uploaded for', async () => {
    const { api } = adminClientAnswering('step-files-200-none.json');

    expect(
      await listFiles(api, filesOfParticipantStep(AUCTION, PARTICIPANT, DEPOSIT_STEP)),
    ).toEqual([]);
  });

  test('are refused for a step that takes none: only a payment and a form step do', async () => {
    const { api } = adminClientAnswering('step-files-409-no-files.json');

    const refusal = await refusalOf(
      listFiles(api, filesOfParticipantStep(AUCTION, PARTICIPANT, DEPOSIT_STEP)),
    );

    expect(refusal).toMatchObject({ status: 409, code: 'step-has-no-files' });
  });

  test('one that no submission names is deleted at its own address', async () => {
    const { api, backend } = adminClientAnswering('step-file-delete-200.json');

    await deleteFile(api, filesOfParticipantStep(AUCTION, PARTICIPANT, DEPOSIT_STEP), RECEIPT);

    expect(backend.onlyCall).toMatchObject({
      method: 'DELETE',
      path: `${ONE}/workflow/${DEPOSIT_STEP}/blobs/${RECEIPT}`,
    });
  });

  test('one that was submitted with the step stays on its record', async () => {
    const { api } = adminClientAnswering('step-file-delete-409-submitted.json');

    const refusal = await refusalOf(
      deleteFile(api, filesOfParticipantStep(AUCTION, PARTICIPANT, DEPOSIT_STEP), RECEIPT),
    );

    expect(refusal).toMatchObject({
      status: 409,
      code: 'step-file-delete-submitted',
      detail:
        'This file was submitted with the step and stays on its record: change the step or submit it again to replace it',
    });
  });
});

describe('the refund account as the profile has it now', () => {
  test('is read by the participant’s username and the id of the copy, with the cheque’s address', async () => {
    const { api, backend } = adminClientAnswering('bank-account-of-200.json');

    const account = await getBankAccountOf(api, 'asha', '6b2f8084847646b18de59559');

    expect(backend.onlyCall.path).toBe('/api/v1/users/asha/bank-details/6b2f8084847646b18de59559');
    expect(account).toMatchObject({ ifscCode: 'AUBL0001234', accountNo: '50100012341234' });
    expect(account.cancelCheckUrl).toContain('/cancel-check');
  });

  test('is refused once the participant deleted the account, and without the permission', async () => {
    const deleted = adminClientAnswering('bank-account-of-404.json');
    const notAllowed = adminClientAnswering('bank-account-of-403.json');

    expect(await refusalOf(getBankAccountOf(deleted.api, 'asha', 'x'))).toMatchObject({
      status: 404,
      code: 'bank-detail-not-found',
    });
    expect(await refusalOf(getBankAccountOf(notAllowed.api, 'asha', 'x'))).toMatchObject({
      status: 403,
    });
  });
});
