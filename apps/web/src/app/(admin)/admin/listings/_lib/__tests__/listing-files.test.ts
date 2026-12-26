import type { StoredFile } from '@oxneer/api';

import { otherFilesOf, picturesOf, standingPictureId } from '../listing-files';

const file = (id: string, type: StoredFile['type']): StoredFile => ({ id, type, fileName: id });

const files = [
  file('certificate', 'DOCUMENT'),
  file('front', 'IMAGE'),
  file('tour', 'VIDEO'),
  file('back', 'IMAGE'),
];

test('pictures are told from videos and documents by what the backend read them as', () => {
  expect(picturesOf(files).map((picture) => picture.id)).toEqual(['front', 'back']);
  expect(otherFilesOf(files).map((other) => other.id)).toEqual(['certificate', 'tour']);
});

test('the chosen picture stands for the listing', () => {
  expect(standingPictureId(files, 'back')).toBe('back');
});

test('with none chosen, or one that is gone, the first picture uploaded stands for it', () => {
  expect(standingPictureId(files, null)).toBe('front');
  expect(standingPictureId(files, 'deleted')).toBe('front');
});

test('a listing without a picture has none to stand for it', () => {
  expect(standingPictureId([file('certificate', 'DOCUMENT')], null)).toBeNull();
});
