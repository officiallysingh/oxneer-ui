import type { StoredFile } from '@oxneer/api';

import { MAX_AUCTION_FILES, groupsOf, ownFilesOf, roomLeft } from '../auctionFiles';

const file = (
  id: string,
  type: StoredFile['type'],
  classifier = 'AUCTION_FILE',
  fileName = `${id}.bin`,
): StoredFile => ({ id, type, classifier, fileName });

// As the backend lists them for an auction: its listing's first, then its own.
const LISTED = [
  file('l1', 'IMAGE', 'LISTING_FILE'),
  file('t1', 'DOCUMENT', 'WORKFLOW_FILE'),
  file('a1', 'IMAGE'),
  file('a2', 'DOCUMENT'),
  file('a3', 'VIDEO'),
  file('a4', 'IMAGE'),
];

describe('the auction’s own files', () => {
  test('are those uploaded to it: not its listings’ and not a step’s document', () => {
    expect(ownFilesOf(LISTED).map((one) => one.id)).toEqual(['a1', 'a2', 'a3', 'a4']);
  });

  test('none while the list is not read', () => {
    expect(ownFilesOf(undefined)).toEqual([]);
  });
});

describe('the groups they are shown in', () => {
  test('pictures, videos, documents, each in the order the backend listed them', () => {
    const groups = groupsOf(ownFilesOf(LISTED));

    expect(groups.map((group) => [group.title, group.files.map((one) => one.id)])).toEqual([
      ['Pictures', ['a1', 'a4']],
      ['Videos', ['a3']],
      ['Documents', ['a2']],
    ]);
  });

  test('a group without a file is left out', () => {
    expect(groupsOf([file('a2', 'DOCUMENT')]).map((group) => group.title)).toEqual(['Documents']);
    expect(groupsOf([])).toEqual([]);
  });

  test('a picture kept as a document is among the documents: the backend says what a file is', () => {
    const certificate = { ...file('a9', 'DOCUMENT'), mediaType: 'image/png' };

    expect(groupsOf([certificate]).map((group) => group.title)).toEqual(['Documents']);
  });
});

describe('how many more an auction takes', () => {
  test('fifty of its own at most', () => {
    expect(MAX_AUCTION_FILES).toBe(50);
    expect(roomLeft(ownFilesOf(LISTED))).toBe(46);
  });

  test('none once it has fifty', () => {
    const fifty = Array.from({ length: 50 }, (_, index) => file(`a${index}`, 'IMAGE'));

    expect(roomLeft(fifty)).toBe(0);
  });
});
