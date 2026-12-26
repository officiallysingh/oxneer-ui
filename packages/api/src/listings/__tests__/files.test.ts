/** The thumbnail calls of a listing and the delete of one of its files, against recorded answers. */
import { deleteFile, filesOfListing } from '../../files';
import { isApiProblem } from '../../problem';
import { chooseListingThumbnail, getListingThumbnail } from '../files';
import { listingsClientAnswering } from './recorded';

const ID = '6b2f8c3d847646b18de60cc5';

describe('the picture that stands for a listing', () => {
  test('is read at its own address, without its content', async () => {
    const { api, backend } = listingsClientAnswering('listing-thumbnail-200.json');

    const picture = await getListingThumbnail(api, ID);

    expect(backend.onlyCall.path).toBe(`/api/v1/listings/${ID}/thumbnail`);
    expect(picture).toMatchObject({ fileName: 'front.png', type: 'IMAGE' });
  });

  test('is none for a listing without a picture', async () => {
    const { api } = listingsClientAnswering('listing-thumbnail-404.json');

    expect(await getListingThumbnail(api, ID)).toBeNull();
  });

  test('is chosen with the version the listing was read at, and the listing moves on', async () => {
    const { api, backend } = listingsClientAnswering('listing-thumbnail-choose-200.json');

    const saved = await chooseListingThumbnail(api, ID, 'picture-1', '"4"');

    expect(backend.onlyCall.method).toBe('PATCH');
    expect(backend.onlyCall.path).toBe(`/api/v1/listings/${ID}`);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"4"');
    expect(JSON.parse(backend.onlyCall.body ?? '')).toEqual({ thumbnailId: 'picture-1' });
    expect(saved.etag).toBe('"5"');
  });

  test('the choice is taken back by sending none', async () => {
    const { api, backend } = listingsClientAnswering('listing-thumbnail-clear-200.json');

    const saved = await chooseListingThumbnail(api, ID, null, '"5"');

    expect(JSON.parse(backend.onlyCall.body ?? '')).toEqual({ thumbnailId: null });
    expect(saved.etag).toBe('"6"');
  });

  test('a picture kept as a document cannot be chosen', async () => {
    const { api } = listingsClientAnswering('listing-thumbnail-choose-409.json');

    const refusal = await chooseListingThumbnail(api, ID, 'certificate', '"4"').catch(
      (error: unknown) => error,
    );

    expect(isApiProblem(refusal) && refusal.code).toBe('listing-thumbnail-not-an-image');
  });
});

test('the delete of a file answers the version of the listing after it', async () => {
  const { api, backend } = listingsClientAnswering('listing-file-delete-200.json');

  const deleted = await deleteFile(api, filesOfListing(ID), '6b2f8c73847646b18de60f53');

  expect(backend.onlyCall.path).toBe(`/api/v1/listings/${ID}/blobs/6b2f8c73847646b18de60f53`);
  expect(deleted.etag).toBe('"6"');
});
