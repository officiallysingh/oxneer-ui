import type { StoredFile } from '@oxneer/api';

import { otherFilesOf, picturesOf, roomLeft } from '../listing-files';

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

test('a listing takes files until it is full', () => {
  expect(roomLeft(files, 50)).toBe(46);
  expect(roomLeft(files, 4)).toBe(0);
  expect(roomLeft(files, 3)).toBe(0);
});
