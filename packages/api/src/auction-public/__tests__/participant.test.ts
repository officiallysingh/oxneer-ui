/** One visible auction, the caller's own record and the join, against answers recorded from the backend. */
import { isApiProblem } from '../../problem';
import { nameOf } from '../../wire';
import { getVisibleAuction } from '../auctions';
import { getOwnParticipant, joinAuction } from '../participant';
import { publicClientAnswering } from './recorded';

const AUCTION = '6650f1c2a8b4e93d2c1f0a11';

async function problemOf(call: Promise<unknown>) {
  const problem = await call.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!isApiProblem(problem)) throw new Error('The call was to be refused with a problem.');
  return problem;
}

describe('one auction as the caller may see it', () => {
  test('is read by its id, with its unit, its policies and its steps', async () => {
    const { api, backend } = publicClientAnswering('visible-auction-200-visitor-published.json');

    const auction = await getVisibleAuction(api, AUCTION);

    expect(backend.onlyCall.method).toBe('GET');
    expect(backend.onlyCall.path).toBe(`/api/v1/auctions/${AUCTION}/visible`);
    expect(nameOf(auction.status.type)).toBe('PUBLISHED');
    expect(auction.unit?.openingPrice).toBe(10000);
    expect(auction.policies?.length).toBeGreaterThan(0);
    expect(nameOf(auction.workflow![0]!.phase)).toBe('PRE_AUCTION');
    expect(auction.entryClosesAt).toBe(auction.schedule?.startTime);
    expect(auction.myInvitation).toBeUndefined();
    expect(auction.round).toBeUndefined();
  });

  test('names the invitation of someone who joined, and not of someone whose participation was revoked', async () => {
    const joined = publicClientAnswering('visible-auction-200-joined-published.json');
    const revoked = publicClientAnswering('visible-auction-200-revoked-published.json');

    expect(nameOf((await getVisibleAuction(joined.api, AUCTION)).myInvitation!.status!)).toBe('NA');
    expect((await getVisibleAuction(revoked.api, AUCTION)).myInvitation).toBeUndefined();
  });

  test('carries the round once it is live', async () => {
    const { api } = publicClientAnswering('visible-auction-200-participant-live.json');

    const auction = await getVisibleAuction(api, AUCTION);

    expect(nameOf(auction.status.type)).toBe('LIVE');
    expect(auction.round?.standingPrice).toBe(10000);
    expect(auction.closesAt).toBe(auction.round?.closesAt);
  });

  test('carries until when a running auction can be entered, where that is later than its start', async () => {
    const { api } = publicClientAnswering('visible-auction-200-visitor-live-late-entry.json');

    const auction = await getVisibleAuction(api, AUCTION);

    expect(nameOf(auction.status.type)).toBe('LIVE');
    expect(nameOf(auction.settings.entryClose!.type)).toBe('AT_CLOSE');
    expect(auction.entryClosesAt).toBe(auction.schedule?.endTime);
    expect(auction.entryClosesAt).not.toBe(auction.schedule?.startTime);
  });

  test('carries the clock of a clocked round, whose price is the round’s standing price', async () => {
    const { api } = publicClientAnswering('visible-auction-200-visitor-live-clock.json');

    const { round } = await getVisibleAuction(api, AUCTION);

    expect(round?.type).toBe('FIRST_ACCEPTANCE_ROUND');
    expect(round?.clock).toMatchObject({ price: 10000, tick: 0, nextPrice: 9900 });
    expect(round?.clock?.nextChangeAt).toEqual(expect.any(String));
    expect(round?.standingPrice).toBe(round?.clock?.price);
  });

  test('carries no price of a sealed round', async () => {
    const { api } = publicClientAnswering('visible-auction-200-visitor-live-sealed.json');

    const { round } = await getVisibleAuction(api, AUCTION);

    expect(round?.type).toBe('SEALED_ROUND');
    expect(nameOf(round!.status!)).toBe('ACTIVE');
    expect(round?.standingPrice).toBeUndefined();
    expect(round?.clock).toBeUndefined();
  });

  test('tells the winner alone that they won, and what they still owe', async () => {
    const winner = await getVisibleAuction(
      publicClientAnswering('visible-auction-200-winner-awarded.json').api,
      AUCTION,
    );
    const other = await getVisibleAuction(
      publicClientAnswering('visible-auction-200-other-awarded.json').api,
      AUCTION,
    );

    expect(winner.result?.won).toBe(true);
    expect(winner.status.details?.winnerParticipantId).toBe(winner.result?.winnerParticipantId);
    expect(winner.mySettlements?.[0]?.steps?.length).toBe(1);
    expect(other.result?.won).toBe(false);
    expect(other.status.details).toBeUndefined();
    expect(other.mySettlements).toBeUndefined();
  });

  test('is not found for whoever may not see it', async () => {
    const { api } = publicClientAnswering('visible-auction-404.json');

    const problem = await problemOf(getVisibleAuction(api, AUCTION));

    expect(problem.status).toBe(404);
    expect(problem.is('auction-not-found')).toBe(true);
  });
});

describe('the caller’s own record in an auction', () => {
  test('is read with the steps opened for them', async () => {
    const { api, backend } = publicClientAnswering('own-participant-200-joined.json');

    const record = await getOwnParticipant(api, AUCTION);

    expect(backend.onlyCall.path).toBe(`/api/v1/auctions/${AUCTION}/participants/me`);
    expect(nameOf(record!.invitation!.status)).toBe('NA');
    expect(record!.stepProgress!.map((progress) => nameOf(progress.state))).toEqual(['PENDING']);
  });

  test('is nothing while they have none, and no problem', async () => {
    const { api } = publicClientAnswering('own-participant-404-none.json');

    expect(await getOwnParticipant(api, AUCTION)).toBeNull();
  });

  test('still reads after a revoke, with the auctioneer’s reason', async () => {
    const { api } = publicClientAnswering('own-participant-200-revoked.json');

    const record = await getOwnParticipant(api, AUCTION);

    expect(nameOf(record!.invitation!.status)).toBe('REVOKED');
    expect(record!.invitation!.comments).toBe('The company registration could not be verified');
  });

  test('is refused for nobody signed in: that is no missing record', async () => {
    const { api } = publicClientAnswering('own-participant-401-visitor.json');

    const problem = await problemOf(getOwnParticipant(api, AUCTION));

    expect(problem.is('insufficient-authentication-exception')).toBe(true);
  });
});

describe('joining a public auction', () => {
  test('sends no body and answers the id of the new record', async () => {
    const { api, backend } = publicClientAnswering('join-201.json');

    const participantId = await joinAuction(api, AUCTION);

    const join = backend.onlyCall;
    expect(join.method).toBe('POST');
    expect(join.path).toBe(`/api/v1/auctions/${AUCTION}/participants/me`);
    expect(join.body).toBe('');
    expect(participantId).toMatch(/^[0-9a-f]{24}$/);
  });

  test.each([
    ['join-409-already.json', 'participant-already-exists'],
    ['join-409-entry-closed.json', 'auction-entry-closed'],
    ['join-409-not-published.json', 'join-auction-not-published'],
    ['join-409-revoked.json', 'participation-revoked'],
  ])('a refusal (%s) is thrown with its code %s', async (file, code) => {
    const { api } = publicClientAnswering(file);

    const problem = await problemOf(joinAuction(api, AUCTION));

    expect(problem.status).toBe(409);
    expect(problem.code).toBe(code);
    expect(problem.detail).not.toBe('');
  });

  test('a private auction refuses with a code of its own, which is not the missing permission', async () => {
    const { api } = publicClientAnswering('join-403-not-public.json');

    const problem = await problemOf(joinAuction(api, AUCTION));

    expect(problem.status).toBe(403);
    expect(problem.code).toBe('join-auction-not-public');
    expect(problem.is('authorization-denied-exception')).toBe(false);
  });
});
