/** The managed types: against the answers recorded from the backend. */
import { nameOf } from '../../wire';
import { ApiProblem } from '../../problem';
import {
  createManagedType,
  deleteManagedType,
  getManagedType,
  listManagedTypeRevisions,
  listManagedTypes,
  listManagedTypeSummaries,
  type ManagedTypeCreation,
} from '../managed-types';
import { listManagedTypeKinds } from '../model';
import { metadataClientAnswering } from './recorded';

const ID = '6b2f7bf8847646b18de575fa';

async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const error = await call.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof ApiProblem)) throw new Error('The call was not refused.');
  return error;
}

describe('the list of managed types', () => {
  test('is a page of one kind, searched by phrases and ordered by name, without the properties', async () => {
    const { api, backend } = metadataClientAnswering('managed-types-page-200.json');

    const page = await listManagedTypes(api, {
      type: 'CATALOGUE',
      phrases: ['fifty'],
      page: 0,
      size: 20,
      sort: ['name,asc'],
    });

    const asked = new URLSearchParams(backend.onlyCall.search);
    expect(backend.onlyCall.path).toBe('/api/v1/meta-data/managed-types');
    expect(asked.get('type')).toBe('CATALOGUE');
    expect(asked.getAll('phrases')).toEqual(['fifty']);
    expect(asked.getAll('sort')).toEqual(['name,asc']);
    expect(page.page.totalRecords).toBe(1);
    expect(page.content).toEqual([
      {
        id: ID,
        name: 'Lane fifty phone catalogue',
        description: 'What is said of a phone that is sold',
        type: 'CATALOGUE',
        tags: expect.arrayContaining(['phone', 'lane50']),
        deleted: false,
        latestRevision: 1,
      },
    ]);
  });

  test('refuses a kind the backend does not know', async () => {
    const { api } = metadataClientAnswering('managed-types-page-400-type.json');

    const refusal = await refusalOf(listManagedTypes(api, { type: 'CUSTOM_FORM' as 'FORM' }));

    expect(refusal.status).toBe(400);
    expect(refusal.code).toBe('bad-request');
  });
});

test('the types to choose from are read whole, each with its latest revision', async () => {
  const { api, backend } = metadataClientAnswering('managed-type-summaries-200.json');

  const summaries = await listManagedTypeSummaries(api, { type: 'CATALOGUE', phrases: ['fifty'] });

  const asked = new URLSearchParams(backend.onlyCall.search);
  expect(backend.onlyCall.path).toBe('/api/v1/meta-data/managed-types/summaries');
  expect(asked.get('type')).toBe('CATALOGUE');
  expect(asked.getAll('phrases')).toEqual(['fifty']);
  expect(summaries).toEqual([
    {
      id: ID,
      name: 'Lane fifty phone catalogue',
      description: 'What is said of a phone that is sold',
      type: 'CATALOGUE',
      latestRevision: 1,
    },
  ]);
});

test('a type is read with its version and the properties of its latest revision', async () => {
  const { api, backend } = metadataClientAnswering('managed-type-get-200.json');

  const read = await getManagedType(api, ID);

  expect(backend.onlyCall.path).toBe(`/api/v1/meta-data/managed-types/${ID}`);
  expect(read.etag).toBe('"0"');
  expect(read.data).toMatchObject({ id: ID, type: 'CATALOGUE', latestRevision: 1, deleted: false });
  expect(
    read.data.properties.map((property) => [property.name, nameOf(property.dataType)]),
  ).toEqual([
    ['brand', 'STRING'],
    ['display', 'GROUP'],
    ['colours', 'LIST'],
  ]);
});

test('a new type has one revision, which changed nothing', async () => {
  const { api, backend } = metadataClientAnswering('managed-type-revisions-200.json');

  const revisions = await listManagedTypeRevisions(api, ID);

  expect(backend.onlyCall.path).toBe(`/api/v1/meta-data/managed-types/${ID}/revisions`);
  expect(revisions).toEqual([expect.objectContaining({ revision: 1, changes: [] })]);
});

test('the kinds are read with the platform’s words for them', async () => {
  const { api, backend } = metadataClientAnswering('managed-type-kinds-200.json');

  const kinds = await listManagedTypeKinds(api);

  expect(backend.onlyCall.path).toBe('/api/v1/meta-data/model/managed-types/types');
  expect(kinds).toEqual([
    { name: 'CATALOGUE', label: 'Catalogue' },
    { name: 'FORM', label: 'Form' },
  ]);
});

describe('a delete', () => {
  test('is sent to the type', async () => {
    const { api, backend } = metadataClientAnswering('managed-type-delete-200.json');

    await deleteManagedType(api, ID);

    expect(backend.onlyCall.method).toBe('DELETE');
    expect(backend.onlyCall.path).toBe(`/api/v1/meta-data/managed-types/${ID}`);
  });

  test('of a type that is gone is refused by its code', async () => {
    const { api } = metadataClientAnswering('managed-type-delete-404.json');

    const refusal = await refusalOf(deleteManagedType(api, ID));

    expect(refusal.status).toBe(404);
    expect(refusal.code).toBe('managed-type-not-found');
  });
});

describe('a creation', () => {
  const BIDDER_FORM: ManagedTypeCreation = {
    name: 'Lane fifty bidder form',
    description: 'What a bidder says of the company',
    type: 'FORM',
    tags: ['bidder'],
    properties: [
      {
        name: 'company',
        label: 'Company',
        dataType: 'STRING',
        validators: [{ type: 'NOT_BLANK' }],
      },
    ],
  };

  test('sends the kind and the properties by their names, and answers the id', async () => {
    const { api, backend } = metadataClientAnswering('managed-type-create-201.json');

    const created = await createManagedType(api, BIDDER_FORM);

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe('/api/v1/meta-data/managed-types');
    expect(JSON.parse(backend.onlyCall.body)).toEqual(BIDDER_FORM);
    expect(created.id).toBe('6b2f7d53847646b18de57844');
  });

  test('with a name another type has is a conflict that says so, without a field', async () => {
    const { api } = metadataClientAnswering('managed-type-create-409-name.json');

    const refusal = await refusalOf(createManagedType(api, BIDDER_FORM));

    expect(refusal.code).toBe('conflict');
    expect(refusal.detail).toBe('A managed type with this name already exists');
    expect(refusal.violations).toEqual([]);
  });

  test('with a description another type has is a conflict that names nothing', async () => {
    const { api } = metadataClientAnswering('managed-type-create-409-description.json');

    const refusal = await refusalOf(createManagedType(api, BIDDER_FORM));

    expect(refusal.code).toBe('conflict');
    expect(refusal.detail).toBe('The request conflicts with existing data');
    expect(refusal.violations).toEqual([]);
  });

  test('that the backend’s rules refuse names each field', async () => {
    const { api } = metadataClientAnswering('managed-type-create-400.json');

    const refusal = await refusalOf(createManagedType(api, BIDDER_FORM));

    expect(refusal.violations.map((violation) => violation.field).sort()).toEqual([
      'description',
      'name',
      'properties',
      'tags[]',
    ]);
  });
});
