import type { FormTypeRevision } from '@oxneer/api';

import { approvalWords, changesLine, revisionLabel, revisionsNewestFirst } from '../form-types';

// As the backend lists them (recorded: form-type-revisions-200.json).
const REVISIONS: FormTypeRevision[] = [
  { revision: 1, note: 'Says profession', changes: [] },
  {
    revision: 2,
    note: 'Asks for the company, no longer for the experience',
    changes: [
      { path: 'experience', type: 'REMOVED' },
      { path: 'company', type: 'ADDED' },
    ],
  },
];

describe('the versions of a form', () => {
  test('are offered newest first: the latest is the one a new step takes', () => {
    expect(revisionsNewestFirst(REVISIONS).map((revision) => revision.revision)).toEqual([2, 1]);
    expect(REVISIONS.map((revision) => revision.revision)).toEqual([1, 2]);
  });

  test('are named by their number, the latest marked', () => {
    expect(revisionLabel(2, 2)).toBe('Version 2 (latest)');
    expect(revisionLabel(1, 2)).toBe('Version 1');
  });

  test('say what they changed from the one before, each field by its path', () => {
    expect(changesLine(REVISIONS[1]?.changes)).toBe('Removed experience · Added company');
    expect(
      changesLine([
        { path: 'company.size', type: 'DATA_TYPE_CHANGED' },
        { path: 'occupation', type: 'RULES_TIGHTENED' },
        { path: 'brands[]', type: 'RULES_LOOSENED' },
        { path: 'occupation', type: 'LABEL_CHANGED' },
        { path: 'occupation', type: 'DISPLAY_CHANGED' },
      ]),
    ).toBe(
      'Changed the type of company.size · Stricter rules for occupation · Looser rules for brands[] · Renamed occupation · Changed the look of occupation',
    );
  });

  test('say nothing where nothing changed: the first version, or none read', () => {
    expect(changesLine([])).toBe('');
    expect(changesLine(null)).toBe('');
    expect(changesLine(undefined)).toBe('');
  });
});

describe('who approves an entry of the participation form', () => {
  test('is said in words', () => {
    expect(approvalWords(true)).toBe('approved by the auctioneer');
    expect(approvalWords(false)).toBe('approved automatically');
  });
});
