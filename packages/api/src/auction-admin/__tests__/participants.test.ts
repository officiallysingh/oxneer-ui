/** The participants of an auction, against the answers recorded from the backend. */
import { isApiProblem } from '../../problem';
import { nameOf } from '../../wire';
import { listAuctionSteps } from '../auction';
import { listParticipants } from '../participants';
import { adminClientAnswering } from './recorded';

const ID = '6b2f63a7847646b18de4823f';
const AUCTION = `/api/v1/auctions/${ID}`;

describe('the list of participants', () => {
  test('answers a page of participants, each with the invitation and the progress on every step', async () => {
    const { api, backend } = adminClientAnswering('participants-list-200.json');

    const page = await listParticipants(api, ID, { page: 0, size: 16 });

    expect(backend.onlyCall.path).toBe(`${AUCTION}/participants`);
    expect(page.page.totalRecords).toBe(2);
    const [first] = page.content;
    expect(first).toMatchObject({ name: 'Bela Bidder', existingUser: true, userDeleted: false });
    // Someone who joined a public auction has no invitation to answer: NA, and no code.
    expect(first?.invitation && nameOf(first.invitation.status)).toBe('NA');
    expect(first?.invitation?.code).toBeNull();
    expect(first?.stepProgress?.map((progress) => nameOf(progress.state))).toEqual(['COMPLETED']);
  });

  test('sends each filter as the backend names it, a list as one parameter for each value', async () => {
    const { api, backend } = adminClientAnswering('participants-list-200.json');

    await listParticipants(api, ID, {
      phrases: ['bela', 'oxneer.test'],
      invitationStatus: ['NA', 'ACCEPTED'],
      stepState: ['SUBMITTED'],
      stepId: '6b2f63a7847646b18de482b5',
      sort: ['name,asc', 'loginName,asc'],
      page: 1,
      size: 32,
    });

    const sent = new URLSearchParams(backend.onlyCall.search);
    expect(sent.getAll('phrases')).toEqual(['bela', 'oxneer.test']);
    expect(sent.getAll('invitationStatus')).toEqual(['NA', 'ACCEPTED']);
    expect(sent.getAll('stepState')).toEqual(['SUBMITTED']);
    expect(sent.get('stepId')).toBe('6b2f63a7847646b18de482b5');
    expect(sent.getAll('sort')).toEqual(['name,asc', 'loginName,asc']);
    expect(sent.get('page')).toBe('1');
    expect(sent.get('size')).toBe('32');
  });

  test('a sort by anything but the name and the login name is refused', async () => {
    const { api } = adminClientAnswering('participants-list-400-invalid-sort.json');

    const refusal = await listParticipants(api, ID, { sort: ['emailId,asc'] }).catch(
      (problem: unknown) => problem,
    );

    expect(isApiProblem(refusal) && refusal.code).toBe('invalid-sort-property');
  });
});

describe('the steps of an auction', () => {
  test('are answered in the order of each phase, with what the view needs of each', async () => {
    const { api, backend } = adminClientAnswering('workflow-200.json');

    const steps = await listAuctionSteps(api, ID);

    expect(backend.onlyCall.path).toBe(`${AUCTION}/workflow`);
    expect(steps.map((step) => [step.name, nameOf(step.phase), step.mandatory])).toEqual([
      ['Terms and Conditions', 'PRE_AUCTION', true],
      ['Winning amount', 'POST_AUCTION', true],
    ]);
  });

  test('a step with a deadline says how long before the start it is due', async () => {
    const { api } = adminClientAnswering('workflow-200-terms-with-deadline.json');

    const [terms] = await listAuctionSteps(api, '6b2f6a06847646b18de4bdde');

    // Invitations go out until the first mandatory step before the auction is due.
    expect(terms).toMatchObject({ mandatory: true, deadline: 'PT59M53S' });
    expect(terms && nameOf(terms.phase)).toBe('PRE_AUCTION');
  });
});
