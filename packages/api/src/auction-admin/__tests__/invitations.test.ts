/** Inviting people, against the answers a private and a public auction of the backend gave. */
import { isApiProblem, type ApiProblem } from '../../problem';
import { nameOf } from '../../wire';
import { findUsersToInvite, inviteParticipant } from '../invitations';
import { getParticipant, listParticipants } from '../participants';
import { adminAnswer, adminClientAnswering } from './recorded';

const ID = '6b2f69af847646b18de4bd2f';
const AUCTION = `/api/v1/auctions/${ID}`;

/** The problem a call is refused with. */
async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const refusal: unknown = await call.then(
    () => null,
    (problem: unknown) => problem,
  );
  if (!isApiProblem(refusal)) throw new Error('The call was not refused.');
  return refusal;
}

describe('the search for whom to invite', () => {
  test('answers the users every phrase is found in', async () => {
    const { api, backend } = adminClientAnswering('users-to-invite-200.json');

    const users = await findUsersToInvite(api, ['indu', 'invitee']);

    expect(backend.onlyCall.path).toBe('/api/v1/users/summaries');
    expect(new URLSearchParams(backend.onlyCall.search).getAll('phrases')).toEqual([
      'indu',
      'invitee',
    ]);
    expect(users).toMatchObject([{ firstName: 'Indu', lastName: 'Invitee', enabled: true }]);
  });

  test('is refused without a phrase', async () => {
    const { api } = adminClientAnswering('users-to-invite-400-no-phrase.json');

    const refusal = await refusalOf(findUsersToInvite(api, []));

    expect(refusal).toMatchObject({ status: 400, code: 'bad-request' });
  });
});

describe('an invitation', () => {
  test('is sent by username and answers the participant it belongs to', async () => {
    const { api, backend } = adminClientAnswering('invitation-201.json');

    const sent = await inviteParticipant(api, ID, { loginName: 'asha.rao' });

    expect(backend.onlyCall.path).toBe(`${AUCTION}/invitations`);
    expect(JSON.parse(backend.onlyCall.body)).toEqual({
      loginName: 'asha.rao',
      forceReInvite: false,
    });
    expect(sent.id).toBe(adminAnswer('invitation-201.json').location?.split('/').pop());
  });

  test('goes to an email nobody has an account with, with the mobile number given', async () => {
    const { api, backend } = adminClientAnswering('invitation-201-by-email.json');

    const sent = await inviteParticipant(api, ID, {
      loginName: 'new.person@example.com',
      mobileNo: '9876500001',
    });

    expect(JSON.parse(backend.onlyCall.body)).toEqual({
      loginName: 'new.person@example.com',
      mobileNo: '9876500001',
      forceReInvite: false,
    });
    expect(sent.id).toEqual(expect.any(String));
  });

  test('sent again within five minutes is refused with the time it can be sent again', async () => {
    const { api } = adminClientAnswering('invitation-429-too-early.json');

    const refusal = await refusalOf(inviteParticipant(api, ID, { loginName: 'asha.rao' }));

    expect(refusal).toMatchObject({ status: 429, code: 'too-early-to-reinvite' });
    expect(refusal.detail).toMatch(
      /^An invitation was sent to \S+ recently\. It can be sent again after /,
    );
  });

  test('is sent anyway with forceReInvite, to the same participant', async () => {
    const { api, backend } = adminClientAnswering('invitation-201-sent-anyway.json');

    const sent = await inviteParticipant(api, ID, { loginName: 'asha.rao', forceReInvite: true });

    expect(JSON.parse(backend.onlyCall.body)).toEqual({
      loginName: 'asha.rao',
      forceReInvite: true,
    });
    expect(sent.id).toBe(adminAnswer('invitation-201.json').location?.split('/').pop());
  });

  test.each([
    ['invitation-404-user-not-found.json', 404, 'user-not-found'],
    ['invitation-409-not-published.json', 409, 'invite-auction-not-published'],
    ['invitation-409-too-late.json', 409, 'invite-too-late'],
    ['invitation-409-already-accepted.json', 409, 'invitation-already-accepted'],
    ['invitation-409-not-applicable.json', 409, 'invitation-not-applicable'],
  ])('%s is a refusal by its code', async (file, status, code) => {
    const { api } = adminClientAnswering(file);

    const refusal = await refusalOf(inviteParticipant(api, ID, { loginName: 'asha.rao' }));

    expect(refusal).toMatchObject({ status, code });
  });

  test('a login name that is neither a username nor an email is a violation of another property (BF-30-02)', async () => {
    const { api } = adminClientAnswering('invitation-400-login-name.json');

    const refusal = await refusalOf(inviteParticipant(api, ID, { loginName: 'two words' }));

    expect(refusal.violations).toEqual([
      {
        field: 'loginNameUsernameOrEmailId',
        message: 'Give the username of a user, or the email address of the person to invite',
      },
    ]);
  });

  test('nobody named is a violation of the login name', async () => {
    const { api } = adminClientAnswering('invitation-400-nobody.json');

    const refusal = await refusalOf(inviteParticipant(api, ID, { loginName: '' }));

    expect(refusal.violations).toEqual([{ field: 'loginName', message: 'must not be empty' }]);
  });

  test('to a public auction is a notice, answered like an invitation', async () => {
    const { api, backend } = adminClientAnswering('invitation-201-notice.json');
    const publicAuction = '6b2f69af847646b18de4bd54';

    const written = await inviteParticipant(api, publicAuction, { loginName: 'asha.rao' });

    expect(backend.onlyCall.path).toBe(`/api/v1/auctions/${publicAuction}/invitations`);
    expect(written.id).toBe('6b2f69b0847646b18de4bd6e');
  });

  test('a mobile number that is not ten digits beginning with 6 to 9 is refused at its field (BF-30-01)', async () => {
    const { api } = adminClientAnswering('invitation-400-mobile.json');

    const refusal = await refusalOf(
      inviteParticipant(api, ID, { loginName: 'new.person@example.com', mobileNo: '123' }),
    );

    expect(refusal.violations.map((violation) => violation.field)).toEqual(['mobileNo']);
  });
});

describe('who was invited', () => {
  test('a user invited to a private auction has a code and a time to accept by', async () => {
    const { api, backend } = adminClientAnswering('participant-200-invited.json');

    const participant = await getParticipant(api, ID, '6b2f69af847646b18de4bd4b');

    expect(backend.onlyCall.path).toBe(`${AUCTION}/participants/6b2f69af847646b18de4bd4b`);
    expect(participant.existingUser).toBe(true);
    expect(participant.invitation).toMatchObject({
      code: expect.stringMatching(/^\d{6}$/),
      count: 2,
    });
    expect(participant.invitation && nameOf(participant.invitation.status)).toBe('INVITED');
    expect(participant.invitation?.expiresAt).toEqual(expect.any(String));
  });

  test('someone without an account has neither a username nor a name', async () => {
    const { api } = adminClientAnswering('participant-200-not-registered.json');

    const participant = await getParticipant(api, ID, '6b2f69af847646b18de4bd4e');

    expect(participant).toMatchObject({
      existingUser: false,
      username: null,
      name: null,
      mobileNo: '9876500001',
    });
  });

  test('a public auction’s notice has neither a code nor an expiry', async () => {
    const { api } = adminClientAnswering('participant-200-announced.json');

    const participant = await getParticipant(api, ID, '6b2f69b0847646b18de4bd6e');

    expect(participant.invitation && nameOf(participant.invitation.status)).toBe('ANNOUNCED');
    expect(participant.invitation).toMatchObject({ code: null, expiresAt: null, count: 1 });
  });

  test('an id the auction does not have is not found', async () => {
    const { api } = adminClientAnswering('participant-404.json');

    const refusal = await refusalOf(getParticipant(api, ID, '6b2f63a7847646b18de4823f'));

    expect(refusal).toMatchObject({ status: 404, code: 'participant-not-found' });
  });

  test('the list of a private auction holds the invited, registered or not', async () => {
    const { api } = adminClientAnswering('participants-list-200-private.json');

    const page = await listParticipants(api, ID, {});

    expect(page.content.map((participant) => participant.existingUser)).toEqual([false, true]);
  });
});
