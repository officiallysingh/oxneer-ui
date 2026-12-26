/** The forms a step can ask for: against the answers recorded from the backend. */
import { getFormType, listFormTypeRevisions, listFormTypes } from '../form-types';
import { metadataClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';

describe('the forms to choose from', () => {
  test('are the managed types of the kind FORM, each with its latest revision', async () => {
    const { api, backend } = metadataClientAnswering('form-types-summaries-200.json');

    const forms = await listFormTypes(api);

    const asked = new URLSearchParams(backend.onlyCall.search);
    expect(backend.onlyCall.method).toBe('GET');
    expect(backend.onlyCall.path).toBe('/api/v1/meta-data/managed-types/summaries');
    expect(asked.get('type')).toBe('FORM');
    expect(asked.has('phrases')).toBe(false);
    expect(forms).toEqual([
      {
        id: ID,
        name: 'Bidder profile',
        description: 'Who is bidding',
        type: 'FORM',
        latestRevision: 2,
      },
    ]);
  });

  test('are searched by words of their name', async () => {
    const { api, backend } = metadataClientAnswering('form-types-summaries-200.json');

    await listFormTypes(api, 'bidder profile');

    expect(new URLSearchParams(backend.onlyCall.search).getAll('phrases')).toEqual([
      'bidder profile',
    ]);
  });

  test('list their revisions, each with its note and what changed from the one before', async () => {
    const { api, backend } = metadataClientAnswering('form-type-revisions-200.json');

    const revisions = await listFormTypeRevisions(api, ID);

    expect(backend.onlyCall.path).toBe(`/api/v1/meta-data/managed-types/${ID}/revisions`);
    expect(revisions.map((revision) => revision.revision)).toEqual([1, 2]);
    expect(revisions[1]).toEqual(
      expect.objectContaining({
        note: 'Asks for the company, no longer for the experience',
        changes: [
          { path: 'experience', type: 'REMOVED' },
          { path: 'company', type: 'ADDED' },
        ],
      }),
    );
  });

  test('are still read by their id once deleted, and say so: a step may hold one', async () => {
    const { api, backend } = metadataClientAnswering('form-type-get-200-deleted.json');

    const form = await getFormType(api, ID);

    expect(backend.onlyCall.path).toBe(`/api/v1/meta-data/managed-types/${ID}`);
    expect(form).toEqual(
      expect.objectContaining({ name: 'Bidder profile', deleted: true, latestRevision: 2 }),
    );
  });
});
