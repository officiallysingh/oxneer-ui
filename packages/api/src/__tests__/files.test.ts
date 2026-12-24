/**
 * The file functions against the answers recorded from a draft auction. `npm run test:live` runs
 * the same functions against the backend, on a listing.
 */
import {
  deleteFile,
  fileContentAddress,
  filesOfAuction,
  filesOfListing,
  getFile,
  listFiles,
  propertyFilesOfListing,
  uploadFile,
  workflowFilesOfAuction,
} from '../files';
import { clientAnswering } from '../testing/fake-backend';
import { recordedAnswer } from '../testing/recorded';

const AUCTION = '6b2cfa7872f8aec7728fedfe';
const place = filesOfAuction(AUCTION);
const picture = () => new File(['not really a picture'], 'front.png', { type: 'image/png' });

describe('the places that keep files', () => {
  test('each is the address its calls start with', () => {
    expect(filesOfAuction('a1').address).toBe('/api/v1/auctions/a1/blobs');
    expect(workflowFilesOfAuction('a1').address).toBe('/api/v1/auctions/a1/workflow/blobs');
    expect(filesOfListing('l1').address).toBe('/api/v1/listings/l1/blobs');
    expect(propertyFilesOfListing('l1').address).toBe('/api/v1/listings/l1/properties/blobs');
  });

  test('the content of a file is at its download address', () => {
    expect(fileContentAddress(place, 'f1')).toBe(`/api/v1/auctions/${AUCTION}/blobs/f1/download`);
  });

  test('the recorded upload was answered from the address the place names', () => {
    const recorded = recordedAnswer('194-file-upload.json');

    expect(recorded.path).toBe(place.address);
    expect(recorded.location).toMatch(new RegExp(`${place.address}/[0-9a-f]{24}$`));
  });
});

describe('uploadFile', () => {
  test('posts the file as the one multipart part `file`, with its name', async () => {
    const { api, backend } = clientAnswering('194-file-upload.json');

    await uploadFile(api, place, picture());

    const call = backend.onlyCall;
    expect(`${call.method} ${call.path}${call.search}`).toBe(`POST ${place.address}`);
    expect(call.headers.get('Content-Type')).toMatch(/^multipart\/form-data; boundary=/);
    expect(call.body.match(/Content-Disposition: form-data/g)).toHaveLength(1);
    expect(call.body).toContain('name="file"; filename="front.png"');
    expect(call.body).toContain('not really a picture');
  });

  test('gives the id of the new file and the next version of the auction', async () => {
    const { api } = clientAnswering('194-file-upload.json');

    const uploaded = await uploadFile(api, place, picture());

    expect(uploaded).toEqual({ id: '6b2cfa7872f8aec7728fee05', etag: '"2"' });
  });

  test('carries the CSRF token, as every change does', async () => {
    const { api, backend } = clientAnswering('194-file-upload.json');

    await uploadFile(api, place, picture());

    expect(backend.onlyCall.headers.get('X-XSRF-TOKEN')).toBe('token');
  });

  test('asks to keep an image as a document only when told to', async () => {
    const { api, backend } = clientAnswering('195-file-upload-as-document.json');

    await uploadFile(api, place, picture(), { asDocument: true });

    expect(backend.onlyCall.search).toBe('?document=true');
  });

  test('a file over the limit is thrown with the backend’s sentence', async () => {
    const { api } = clientAnswering('200-file-too-large.json');

    const call = uploadFile(api, place, picture());

    await expect(call).rejects.toMatchObject({
      status: 413,
      code: 'blob-max-size-exceeded',
      detail: 'Uploaded file size 1471213B exceeds maximum allowed size 1048576B',
    });
  });

  test('a file of no accepted type is thrown with what it was read as', async () => {
    const { api } = clientAnswering('201-file-type-not-allowed.json');

    const call = uploadFile(api, place, picture());

    await expect(call).rejects.toMatchObject({
      status: 415,
      code: 'blob-media-type-not-allowed',
      detail: 'Invalid Media Type application/x-msdownload',
    });
  });

  test('works the same at a workflow’s place', async () => {
    const { api, backend } = clientAnswering('204-workflow-file-upload.json');

    const uploaded = await uploadFile(api, workflowFilesOfAuction(AUCTION), picture());

    expect(backend.paths).toEqual([`POST /api/v1/auctions/${AUCTION}/workflow/blobs`]);
    expect(uploaded.id).toBe('6b2cfa7872f8aec7728fee12');
  });
});

describe('listFiles', () => {
  test('gives everything the auction shows: its own files and its listing’s', async () => {
    const { api, backend } = clientAnswering('197-files-list.json');

    const files = await listFiles(api, place);

    expect(backend.paths).toEqual([`GET ${place.address}`]);
    expect(files.map((file) => `${file.classifier} ${file.type} ${file.fileName}`)).toEqual([
      'LISTING_FILE IMAGE iphone-1.jpeg',
      'LISTING_FILE IMAGE iphone-2.jpeg',
      'AUCTION_FILE IMAGE front.png',
      'AUCTION_FILE DOCUMENT certificate.png',
      'AUCTION_FILE DOCUMENT brochure.pdf',
    ]);
  });

  test('an image kept as a document is a DOCUMENT that keeps its image media type', async () => {
    const { api } = clientAnswering('197-files-list.json');

    const files = await listFiles(api, place);

    expect(files.find((file) => file.fileName === 'certificate.png')).toMatchObject({
      type: 'DOCUMENT',
      mediaType: 'image/png',
    });
  });
});

describe('getFile', () => {
  test('reads one file of the place', async () => {
    const { api, backend } = clientAnswering('198-file.json');

    const file = await getFile(api, place, '6b2cfa7872f8aec7728fee05');

    expect(backend.paths).toEqual([`GET ${place.address}/6b2cfa7872f8aec7728fee05`]);
    expect(file).toMatchObject({ fileName: 'front.png', mediaType: 'image/png', type: 'IMAGE' });
  });

  test('a workflow’s file also says its size, its owner and when it was uploaded', async () => {
    const { api } = clientAnswering('205-workflow-file.json');

    const file = await getFile(api, workflowFilesOfAuction(AUCTION), '6b2cfa7872f8aec7728fee12');

    expect(file).toMatchObject({
      size: '595B',
      owner: 'check.aucjfbpobfn',
      uploadedAt: '2026-12-24T16:26:56.889+05:30',
    });
  });

  test('a file that is gone is thrown as blob-not-found', async () => {
    const { api } = clientAnswering('203-file-not-found.json');

    const call = getFile(api, place, '6b2cfa7872f8aec7728fee09');

    await expect(call).rejects.toMatchObject({ status: 404, code: 'blob-not-found' });
  });
});

describe('deleteFile', () => {
  test('deletes the file at its own address and gives the auction’s next version', async () => {
    const { api, backend } = clientAnswering('202-file-delete.json');

    const deleted = await deleteFile(api, place, '6b2cfa7872f8aec7728fee09');

    expect(backend.paths).toEqual([`DELETE ${place.address}/6b2cfa7872f8aec7728fee09`]);
    expect(backend.onlyCall.headers.get('X-XSRF-TOKEN')).toBe('token');
    expect(deleted.etag).toBe('"5"');
  });
});

describe('the recorded download', () => {
  test('came as an attachment under the file’s own name and media type', () => {
    const recorded = recordedAnswer('199-file-download.json');

    expect(recorded.path).toBe(fileContentAddress(place, '6b2cfa7872f8aec7728fee05'));
    expect(recorded.bytes).toEqual({
      contentType: 'image/png',
      disposition: `attachment; filename="front.png"; filename*=UTF-8''front.png`,
      size: 157,
    });
  });
});
