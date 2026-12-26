/**
 * Taking a person out of an auction: cancelling an unanswered invitation, revoking a
 * participation and removing the record, against the answers the backend gave to each.
 */
import { isApiProblem, type ApiProblem } from '../../problem';
import { nameOf } from '../../wire';
import {
  cancelInvitation,
  getParticipant,
  removeParticipant,
  revokeParticipation,
} from '../participants';
import { adminClientAnswering } from './recorded';

const AUCTION = '6b2f7b3c847646b18de56a5d';
const PARTICIPANT = '6b2f7b3c847646b18de56a77';
const ONE = `/api/v1/auctions/${AUCTION}/participants/${PARTICIPANT}`;

/** The problem a call is refused with. */
async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const refusal: unknown = await call.then(
    () => null,
    (problem: unknown) => problem,
  );
  if (!isApiProblem(refusal)) throw new Error('The call was not refused.');
  return refusal;
}

describe('cancelling an invitation', () => {
  test('is a call without a body, after which the invitation reads cancelled and has no code', async () => {
    const { api, backend } = adminClientAnswering(
      'invitation-cancel-200.json',
      'participant-200-cancelled.json',
    );

    await cancelInvitation(api, AUCTION, PARTICIPANT);
    const participant = await getParticipant(api, AUCTION, PARTICIPANT);

    const [cancel] = backend.requests;
    expect(cancel).toMatchObject({ method: 'POST', path: `${ONE}/invitation/cancel`, body: '' });
    expect(participant.invitation && nameOf(participant.invitation.status)).toBe('CANCELLED');
    expect(participant.invitation?.code).toBeNull();
    expect(participant.invitation?.count).toBe(1);
  });

  test.each([
    ['invitation-cancel-409-already-accepted.json', 'invitation-already-accepted'],
    ['invitation-cancel-409-already-declined.json', 'invitation-already-declined'],
    ['invitation-cancel-409-already-cancelled.json', 'invitation-already-cancelled'],
    ['invitation-cancel-409-revoked.json', 'participation-revoked'],
    ['invitation-cancel-409-not-applicable.json', 'invitation-not-applicable'],
    ['invitation-cancel-409-public.json', 'public-invitation-not-cancellable'],
    ['invitation-cancel-409-auction-not-published.json', 'invitation-cancel-auction-not-published'],
  ])('is refused by its code: %s', async (file, code) => {
    const { api } = adminClientAnswering(file);

    const refusal = await refusalOf(cancelInvitation(api, AUCTION, PARTICIPANT));

    expect(refusal).toMatchObject({ status: 409, code });
    expect(refusal.detail).not.toBe('');
  });

  test('is refused for a participant the auction does not have, and without the permission to invite', async () => {
    const unknown = adminClientAnswering('invitation-cancel-404.json');
    const notAllowed = adminClientAnswering('invitation-cancel-403.json');

    expect(await refusalOf(cancelInvitation(unknown.api, AUCTION, PARTICIPANT))).toMatchObject({
      status: 404,
      code: 'participant-not-found',
    });
    expect(await refusalOf(cancelInvitation(notAllowed.api, AUCTION, PARTICIPANT))).toMatchObject({
      status: 403,
    });
  });
});

describe('revoking a participation', () => {
  test('sends the reason as `comments`, and the participant then reads revoked with it', async () => {
    const { api, backend } = adminClientAnswering(
      'revoke-200.json',
      'participant-200-revoked.json',
    );

    await revokeParticipation(
      api,
      AUCTION,
      PARTICIPANT,
      'The company registration could not be verified',
    );
    const participant = await getParticipant(api, AUCTION, PARTICIPANT);

    const [revoke] = backend.requests;
    expect(revoke).toMatchObject({ method: 'POST', path: `${ONE}/revoke` });
    expect(JSON.parse(revoke?.body ?? '')).toEqual({
      comments: 'The company registration could not be verified',
    });
    expect(participant.invitation && nameOf(participant.invitation.status)).toBe('REVOKED');
    expect(participant.invitation?.comments).toContain('could not be verified');
    expect(participant.invitation?.code).toBeNull();
  });

  test.each([
    ['revoke-400-no-reason.json', 'required'],
    ['revoke-400-short.json', '5 to 255 characters'],
  ])('is refused with a violation at `comments`: %s', async (file, said) => {
    const { api } = adminClientAnswering(file);

    const refusal = await refusalOf(revokeParticipation(api, AUCTION, PARTICIPANT, ''));

    expect(refusal).toMatchObject({ status: 400, code: 'method-argument-not-valid-exception' });
    expect(refusal.violations).toHaveLength(1);
    expect(refusal.violations[0]?.field).toBe('comments');
    expect(refusal.violations[0]?.message).toContain(said);
  });

  test.each([
    ['revoke-409-not-taking-part.json', 'participation-revoke-not-taking-part'],
    ['revoke-409-revoked.json', 'participation-revoked'],
    ['revoke-409-auction-not-published.json', 'participation-revoke-auction-not-published'],
  ])('is refused by its code: %s', async (file, code) => {
    const { api } = adminClientAnswering(file);

    const refusal = await refusalOf(
      revokeParticipation(api, AUCTION, PARTICIPANT, 'Not who they said they were'),
    );

    expect(refusal).toMatchObject({ status: 409, code });
  });

  test('is refused for a participant the auction does not have, and without its own permission', async () => {
    const unknown = adminClientAnswering('revoke-404.json');
    const notAllowed = adminClientAnswering('revoke-403.json');
    const reason = 'Not who they said they were';

    expect(
      await refusalOf(revokeParticipation(unknown.api, AUCTION, PARTICIPANT, reason)),
    ).toMatchObject({ status: 404, code: 'participant-not-found' });
    expect(
      await refusalOf(revokeParticipation(notAllowed.api, AUCTION, PARTICIPANT, reason)),
    ).toMatchObject({ status: 403 });
  });
});

describe('removing a participant', () => {
  test('deletes the one record', async () => {
    const { api, backend } = adminClientAnswering('participant-delete-200.json');

    await removeParticipant(api, AUCTION, PARTICIPANT);

    expect(backend.onlyCall).toMatchObject({ method: 'DELETE', path: ONE });
  });

  test.each([
    ['participant-delete-409-payment-made.json', 409, 'participant-delete-payment-made'],
    [
      'participant-delete-409-auction-not-published.json',
      409,
      'participant-delete-auction-not-published',
    ],
    ['participant-delete-404.json', 404, 'participant-not-found'],
  ])('is refused by its code: %s', async (file, status, code) => {
    const { api } = adminClientAnswering(file);

    const refusal = await refusalOf(removeParticipant(api, AUCTION, PARTICIPANT));

    expect(refusal).toMatchObject({ status, code });
  });

  test('is refused without the permission to delete participants', async () => {
    const { api } = adminClientAnswering('participant-delete-403.json');

    expect(await refusalOf(removeParticipant(api, AUCTION, PARTICIPANT))).toMatchObject({
      status: 403,
    });
  });
});
