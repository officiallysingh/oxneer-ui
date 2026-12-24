/**
 * The file functions against the running backend, on a listing made for this run: upload, list,
 * read, download, the refusals, delete. Run with `npm run test:live -w @oxneer/api`.
 */
import crypto from 'node:crypto';
import zlib from 'node:zlib';

import {
  deleteFile,
  fileContentAddress,
  filesOfListing,
  getFile,
  listFiles,
  uploadFile,
  type FilePlace,
} from '../files';
import { signIn, signOut } from '../session';
import { dataOf } from '../versioned';
import { BASE_URL, newSession, seedAdmin, uniqueName } from '../testing/backend';

const { api, cookies } = newSession();
let listingId: string;
let place: FilePlace;
let pictureId: string;

/** A real PNG. Random pixels do not compress, so 700 × 700 of them are over the 1 MB of an image. */
function png(width: number, height: number, noisy = false): Uint8Array<ArrayBuffer> {
  const rowLength = 1 + width * 3;
  const pixels = noisy
    ? crypto.randomBytes(rowLength * height)
    : Buffer.alloc(rowLength * height, 0x80);
  // Each row starts with its filter: none.
  for (let row = 0; row < height; row += 1) pixels[row * rowLength] = 0;

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return new Uint8Array(
    Buffer.concat([
      signature,
      chunk('IHDR', header),
      chunk('IDAT', zlib.deflateSync(pixels)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
}

function chunk(type: string, data: Buffer): Buffer {
  const name = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(zlib.crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

const smallPicture = png(64, 48);

async function listingVersion(): Promise<string | null> {
  const listing = await api.GET('/api/v1/listings/{id}', { params: { path: { id: listingId } } });
  return listing.response.headers.get('ETag');
}

beforeAll(async () => {
  await signIn(api, seedAdmin());
  const subCategories = dataOf(await api.GET('/api/v1/master/sub-categories'));
  const subCategory = subCategories[0]?.id;
  if (!subCategory) throw new Error('The backend has no sub-category to make a listing in');
  const made = await api.POST('/api/v1/listings', {
    body: { name: uniqueName('Files live'), quantity: 1, subCategory },
  });
  listingId = dataOf(made).id as string;
  place = filesOfListing(listingId);
});

afterAll(async () => {
  if (listingId) await api.DELETE('/api/v1/listings/{id}', { params: { path: { id: listingId } } });
  await signOut(api);
});

describe('a file of a listing, from upload to delete', () => {
  test('an upload gives the file’s id, and leaves the listing’s version as it was', async () => {
    const before = await listingVersion();

    const uploaded = await uploadFile(api, place, new File([smallPicture], 'front.png'));
    pictureId = uploaded.id as string;

    expect(uploaded.id).toMatch(/^[0-9a-f]{24}$/);
    // An auction's upload answers the auction's next version; a listing's answers none.
    expect(uploaded.etag).toBeNull();
    expect(await listingVersion()).toBe(before);
  });

  test('the list shows it as what its content is, whatever it was called', async () => {
    const misnamed = await uploadFile(api, place, new File([smallPicture], 'scan.pdf'));

    const files = await listFiles(api, place);

    expect(files.find((file) => file.id === pictureId)).toMatchObject({
      fileName: 'front.png',
      mediaType: 'image/png',
      type: 'IMAGE',
      classifier: 'LISTING_FILE',
    });
    expect(files.find((file) => file.id === misnamed.id)).toMatchObject({
      mediaType: 'image/png',
      type: 'IMAGE',
    });
  });

  test('an image uploaded as a document is a DOCUMENT with its image media type', async () => {
    const uploaded = await uploadFile(api, place, new File([smallPicture], 'certificate.png'), {
      asDocument: true,
    });

    const file = await getFile(api, place, uploaded.id as string);

    expect(file).toMatchObject({ type: 'DOCUMENT', mediaType: 'image/png' });
  });

  test('its content comes back byte for byte from its content address', async () => {
    const answer = await cookies.fetch(`${BASE_URL}${fileContentAddress(place, pictureId)}`);

    expect(answer.status).toBe(200);
    expect(answer.headers.get('Content-Disposition')).toMatch(/^attachment; filename="front.png"/);
    expect(Buffer.from(await answer.arrayBuffer()).equals(Buffer.from(smallPicture))).toBe(true);
  });

  test('a picture over the limit is refused, and nothing of it is kept', async () => {
    const before = await listFiles(api, place);

    const call = uploadFile(api, place, new File([png(700, 700, true)], 'huge.png'));

    await expect(call).rejects.toMatchObject({ status: 413, code: 'blob-max-size-exceeded' });
    expect(await listFiles(api, place)).toHaveLength(before.length);
  });

  test('a file of no accepted type is refused', async () => {
    const program = new Uint8Array([0x4d, 0x5a, ...new Array<number>(200).fill(0x90)]);

    const call = uploadFile(api, place, new File([program], 'setup.exe'));

    await expect(call).rejects.toMatchObject({ status: 415, code: 'blob-media-type-not-allowed' });
  });

  test('a delete takes it out of the list, and a read of it is blob-not-found', async () => {
    const deleted = await deleteFile(api, place, pictureId);

    expect(deleted.etag).toBe(await listingVersion());
    const files = await listFiles(api, place);
    expect(files.map((file) => file.id)).not.toContain(pictureId);
    await expect(getFile(api, place, pictureId)).rejects.toMatchObject({
      status: 404,
      code: 'blob-not-found',
    });
  });
});
