/**
 * The definition read against the running backend, on a definition made and deleted by this run:
 * a group and a list come back as the backend's model has them, and the read needs no sign-in.
 * Run with `npm run test:live -w @oxneer/api`.
 */
import { getDefinitionRevision } from '../definitions';
import { signIn, signOut } from '../session';
import { written } from '../versioned';
import { nameOf } from '../wire';
import { newSession, seedAdmin, uniqueName } from '../testing/backend';

const { api } = newSession();
const visitor = newSession().api;
let typeId: string;

beforeAll(async () => {
  await signIn(api, seedAdmin());
  const answer = await api.POST('/api/v1/meta-data/managed-types', {
    body: {
      name: uniqueName('Live definition'),
      description: 'Made and deleted by the live tests',
      type: 'FORM',
      properties: [
        {
          name: 'occupation',
          label: 'Occupation',
          dataType: 'STRING',
          validators: [{ type: 'NOT_BLANK', message: 'Enter your occupation' }],
        },
        {
          name: 'company',
          label: 'Company',
          dataType: 'GROUP',
          properties: [{ name: 'size', label: 'Employees', dataType: 'INTEGER' }],
        },
        {
          name: 'brands',
          label: 'Brands',
          dataType: 'LIST',
          items: { dataType: 'STRING' },
        },
      ],
    },
  });
  typeId = written(answer).id as string;
});

afterAll(async () => {
  await api.DELETE('/api/v1/meta-data/managed-types/{id}', { params: { path: { id: typeId } } });
  await signOut(api);
});

test('a visitor reads the first revision with its properties in the backend’s model', async () => {
  const definition = await getDefinitionRevision(visitor, typeId, 1);
  const [occupation, company, brands] = definition.properties ?? [];

  expect(definition).toMatchObject({ typeId, revision: 1 });
  expect(occupation).toMatchObject({ name: 'occupation', required: true });
  expect(nameOf(occupation!.dataType)).toBe('STRING');
  expect(nameOf(company!.dataType)).toBe('GROUP');
  expect(company!.properties?.map((property) => property.name)).toEqual(['size']);
  expect(nameOf(brands!.dataType)).toBe('LIST');
  expect(nameOf(brands!.items!.dataType)).toBe('STRING');
});

test('a revision the definition does not have is a 404 problem', async () => {
  const call = getDefinitionRevision(visitor, typeId, 99);

  await expect(call).rejects.toMatchObject({
    status: 404,
    code: 'managed-type-revision-not-found',
  });
});
