/** Accepting and declining an invitation, against answers recorded from the backend. */
import { isApiProblem } from '../../problem';
import { nameOf } from '../../wire';
import { getVisibleAuction } from '../auctions';
import { acceptInvitation, declineInvitation } from '../invitations';
import { getOwnParticipant } from '../participant';
import { publicClientAnswering } from './recorded';

const AUCTION = '6650f1c2a8b4e93d2c1f0a11';
const DECLINE = {
  emailId: 'asha.rao@example.com',
  code: '482913',
  comments: 'Not interested this time',
};

async function problemOf(call: Promise<unknown>) {
  const problem = await call.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!isApiProblem(problem)) throw new Error('The call was to be refused with a problem.');
  return problem;
}

describe('accepting an invitation', () => {
  test('sends the code alone to the auction’s invitations', async () => {
    const { api, backend } = publicClientAnswering('invitation-accept-200.json');

    await acceptInvitation(api, AUCTION, '482913');

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe(`/api/v1/auctions/${AUCTION}/invitations/accept`);
    expect(JSON.parse(backend.onlyCall.body)).toEqual({ code: '482913' });
  });

  test.each([
    ['invitation-accept-400-wrong-code.json', 400, 'invitation-code-wrong'],
    ['invitation-accept-404-not-invited.json', 404, 'participant-not-found'],
    ['invitation-accept-409-already-accepted.json', 409, 'invitation-already-accepted'],
    ['invitation-accept-409-expired.json', 409, 'invitation-expired'],
    ['invitation-accept-409-cancelled.json', 409, 'invitation-already-cancelled'],
    ['invitation-accept-409-revoked.json', 409, 'participation-revoked'],
    ['invitation-accept-409-declined.json', 409, 'invalid-invitation-status-to-accept'],
    ['invitation-accept-401-visitor.json', 401, 'insufficient-authentication-exception'],
  ])('a refusal is told by its code (%s)', async (file, status, code) => {
    const { api } = publicClientAnswering(file);

    const problem = await problemOf(acceptInvitation(api, AUCTION, '482913'));

    expect(problem.status).toBe(status);
    expect(problem.code).toBe(code);
  });

  test('no code is refused with the backend’s own sentence for a person', async () => {
    const { api } = publicClientAnswering('invitation-accept-400-no-code.json');

    const problem = await problemOf(acceptInvitation(api, AUCTION, ''));

    expect(problem.violations[0]?.message).toContain('The invitation code is required');
  });
});

describe('declining an invitation', () => {
  test('sends whose invitation it is, the code and the reason', async () => {
    const { api, backend } = publicClientAnswering('invitation-decline-200.json');

    await declineInvitation(api, AUCTION, DECLINE);

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe(`/api/v1/auctions/${AUCTION}/invitations/decline`);
    expect(JSON.parse(backend.onlyCall.body)).toEqual(DECLINE);
  });

  test.each([
    ['invitation-decline-400-wrong-code.json', 400, 'invitation-code-wrong'],
    ['invitation-decline-409-already-declined.json', 409, 'invitation-already-declined'],
    ['invitation-decline-409-accepted.json', 409, 'invalid-invitation-status-to-decline'],
  ])('a refusal is told by its code (%s)', async (file, status, code) => {
    const { api } = publicClientAnswering(file);

    const problem = await problemOf(declineInvitation(api, AUCTION, DECLINE));

    expect(problem.status).toBe(status);
    expect(problem.code).toBe(code);
  });

  test('a reason that is too short is refused with a violation', async () => {
    const { api } = publicClientAnswering('invitation-decline-400-short-comment.json');

    const problem = await problemOf(
      declineInvitation(api, AUCTION, { ...DECLINE, comments: 'no' }),
    );

    expect(problem.status).toBe(400);
    expect(problem.violations).toHaveLength(1);
  });
});

describe('what an invited person reads', () => {
  test('a private auction names their invitation and until when it stands', async () => {
    const { api } = publicClientAnswering('visible-auction-200-invited-private.json');

    const auction = await getVisibleAuction(api, AUCTION);

    expect(nameOf(auction.accessibility)).toBe('PRIVATE');
    expect(nameOf(auction.myInvitation!.status!)).toBe('INVITED');
    // Until when it stands: a time. In this auction it is when the entry closes, in one with a
    // mandatory step due earlier it is that step's deadline.
    expect(Number.isNaN(Date.parse(auction.myInvitation!.expiresAt!))).toBe(false);
  });

  test.each([
    ['own-participant-200-invited.json', 'INVITED'],
    ['own-participant-200-declined.json', 'DECLINED'],
    ['own-participant-200-cancelled.json', 'CANCELLED'],
    // Until the hourly housekeeping an expired invitation still reads as invited: its time says it.
    ['own-participant-200-invited-expired.json', 'INVITED'],
  ])('their record reads whatever became of the invitation (%s)', async (file, status) => {
    const { api } = publicClientAnswering(file);

    const record = await getOwnParticipant(api, AUCTION);

    expect(nameOf(record!.invitation!.status)).toBe(status);
    expect(record!.invitation!.expiresAt).toEqual(expect.any(String));
  });
});
