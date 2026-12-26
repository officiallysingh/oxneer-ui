import type { StoredFile } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import { groupFiles, mediaOf, sourceOf } from '../auction-files';

/** Two pictures of the listing, then the auction's own: a picture, a picture kept as a document, a PDF. */
const recorded = recordedAnswer('197-files-list.json').body as StoredFile[];

const file = (part: Partial<StoredFile>): StoredFile => ({ id: 'f1', fileName: 'a.bin', ...part });
const namesOf = (files: StoredFile[]) => files.map((each) => each.fileName);

describe('the files of an auction, in groups', () => {
  test('are the pictures, the videos and the documents, by what the backend read each as', () => {
    const groups = groupFiles([
      ...recorded,
      file({ id: 'v1', fileName: 'walkaround.mp4', type: 'VIDEO', mediaType: 'video/mp4' }),
    ]);

    expect(namesOf(groups.pictures)).toEqual(['iphone-1.jpeg', 'iphone-2.jpeg', 'front.png']);
    expect(namesOf(groups.videos)).toEqual(['walkaround.mp4']);
    expect(namesOf(groups.documents)).toEqual(['certificate.png', 'brochure.pdf']);
  });

  test('a picture kept as a document is among the documents, whatever its name and media type', () => {
    const certificate = recorded.find((each) => each.fileName === 'certificate.png')!;
    expect(certificate.mediaType).toBe('image/png');

    const groups = groupFiles([certificate]);

    expect(groups.pictures).toEqual([]);
    expect(groups.documents).toEqual([certificate]);
  });

  test('a file whose kind is not said can still be downloaded: it is a document', () => {
    const unknown = file({ type: null });

    expect(groupFiles([unknown]).documents).toEqual([unknown]);
  });

  test('of no answer and of no files are three empty groups', () => {
    expect(groupFiles(undefined)).toEqual({ pictures: [], videos: [], documents: [] });
    expect(groupFiles([])).toEqual({ pictures: [], videos: [], documents: [] });
  });

  test('the gallery shows the pictures first, then the videos', () => {
    const video = file({ id: 'v1', fileName: 'walkaround.mp4', type: 'VIDEO' });

    const media = mediaOf(groupFiles([video, ...recorded]));

    expect(namesOf(media)).toEqual([
      'iphone-1.jpeg',
      'iphone-2.jpeg',
      'front.png',
      'walkaround.mp4',
    ]);
  });
});

describe('where a document comes from', () => {
  test('the auction’s own file says nothing', () => {
    expect(sourceOf(file({ classifier: 'AUCTION_FILE' }))).toBeNull();
    expect(sourceOf(file({ classifier: null }))).toBeNull();
  });

  test('a listing’s file, and a file of one of its properties, is about the item', () => {
    expect(sourceOf(file({ classifier: 'LISTING_FILE' }))).toBe('About the item');
    expect(sourceOf(file({ classifier: 'LISTING_PROPERTY_FILE' }))).toBe('About the item');
  });

  test('the document of the terms step is the terms', () => {
    expect(sourceOf(file({ classifier: 'WORKFLOW_FILE', partId: 'step-terms' }))).toBe('Terms');
  });
});
