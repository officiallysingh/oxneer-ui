import { ApiProblem, isApiProblem, listListings } from '@oxneer/api';

import { namingTheRefusedField } from '../listingRefusals';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  listListings: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const search = jest.mocked(listListings);

const conflict = (detail: string) =>
  new ApiProblem({ status: 409, code: 'conflict', title: 'Conflict', detail });

const found = (...listings: { id: string; name: string; description: string }[]) =>
  ({ content: listings, page: { totalRecords: listings.length } }) as never;

const violationsOf = (answer: unknown) => (isApiProblem(answer) ? answer.violations : null);

beforeEach(() => search.mockReset());

test('a name another listing has, in other letters, is named at the name', async () => {
  search.mockResolvedValue(found({ id: 'other', name: 'IPHONE 14', description: 'Sealed' }));

  const answer = await namingTheRefusedField(conflict('A listing with this name already exists'), {
    name: 'iPhone 14',
    description: 'Open box',
  });

  // Short words are looked up too: a name can be made of them alone ("TV 4K").
  expect(search).toHaveBeenCalledWith({}, { phrases: ['iphone', '14'], size: 50 });
  expect(violationsOf(answer)).toEqual([
    { field: 'name', message: 'Another listing has this name' },
  ]);
});

test('a description another listing has is named at the description', async () => {
  search.mockResolvedValue(found({ id: 'other', name: 'Another', description: 'Sealed box' }));

  const answer = await namingTheRefusedField(conflict('The request conflicts with existing data'), {
    name: 'iPhone 14',
    description: 'Sealed box',
  });

  expect(violationsOf(answer)).toEqual([
    {
      field: 'description',
      message: 'Another listing has this description: word it differently',
    },
  ]);
});

test('the listing being changed is not its own duplicate, and the search takes five phrases', async () => {
  search.mockResolvedValue(
    found({ id: 'own', name: 'One two three four five six', description: '' }),
  );
  const refusal = conflict('The request conflicts with existing data');

  const answer = await namingTheRefusedField(
    refusal,
    { name: 'One two three four five six' },
    'own',
  );

  expect(search).toHaveBeenCalledWith(
    {},
    { phrases: ['one', 'two', 'three', 'four', 'five'], size: 50 },
  );
  expect(answer).toBe(refusal);
});

test('a sub-category that was deleted meanwhile is named at its field', async () => {
  const refusal = new ApiProblem({
    status: 404,
    code: 'sub-category-not-found',
    title: 'Not Found',
    detail: 'Sub Category not found',
  });

  const answer = await namingTheRefusedField(refusal, { name: 'iPhone 14', subCategory: 'gone' });

  expect(search).not.toHaveBeenCalled();
  expect(violationsOf(answer)).toEqual([
    { field: 'subCategory', message: 'This sub-category no longer exists. Choose another.' },
  ]);
});

test('any other refusal is told as it came', async () => {
  const refusal = new ApiProblem({
    status: 409,
    code: 'listing-used-by-published-auction',
    title: 'Conflict',
    detail: 'Used',
  });

  expect(await namingTheRefusedField(refusal, { name: 'iPhone 14' })).toBe(refusal);
});
