import { listUsers } from '@oxneer/api';

import { downloadCsv } from '@/lib/csv';
import { EXPORT_LIMIT, exportMessage, exportUsersCsv, wasCutOff } from '../export-users';
import { EMPTY_FILTERS } from '../users-filters';

jest.mock('@oxneer/api', () => ({ listUsers: jest.fn() }));
jest.mock('@/lib/api', () => ({ api: {} }));
jest.mock('@/lib/csv', () => ({ downloadCsv: jest.fn() }));

const PAGE_SIZE = 100;

/** A backend holding `total` users, answering the page that is asked for. */
function backendHolding(total: number) {
  jest.mocked(listUsers).mockImplementation(async (_api, query) => {
    const page = query?.page ?? 0;
    const from = page * PAGE_SIZE;
    const length = Math.max(0, Math.min(PAGE_SIZE, total - from));
    const content = Array.from({ length }, (_, index) => ({ username: `user${from + index}` }));
    return {
      content,
      page: { totalRecords: total, hasNext: from + length < total },
    } as unknown as Awaited<ReturnType<typeof listUsers>>;
  });
}

function rowsDownloaded(): unknown[][] {
  const [download] = jest.mocked(downloadCsv).mock.calls;
  if (!download) throw new Error('Nothing was downloaded');
  return download[2];
}

beforeEach(() => jest.clearAllMocks());

describe('exportUsersCsv', () => {
  it('holds every user the filters match, read page after page', async () => {
    backendHolding(250);

    await expect(exportUsersCsv(EMPTY_FILTERS)).resolves.toEqual({ exported: 250, matching: 250 });

    expect(listUsers).toHaveBeenCalledTimes(3);
    expect(rowsDownloaded()).toHaveLength(250);
  });

  it('stops at its limit and says how many users match', async () => {
    backendHolding(EXPORT_LIMIT + 669);

    await expect(exportUsersCsv(EMPTY_FILTERS)).resolves.toEqual({
      exported: EXPORT_LIMIT,
      matching: EXPORT_LIMIT + 669,
    });

    expect(rowsDownloaded()).toHaveLength(EXPORT_LIMIT);
  });

  it('holds nothing when nobody matches', async () => {
    backendHolding(0);

    await expect(exportUsersCsv(EMPTY_FILTERS)).resolves.toEqual({ exported: 0, matching: 0 });
  });
});

describe('what the person is told', () => {
  it('is the number of users when the file holds them all', () => {
    expect(wasCutOff({ exported: 1, matching: 1 })).toBe(false);
    expect(exportMessage({ exported: 1, matching: 1 })).toBe('Exported 1 user');
    expect(exportMessage({ exported: 42, matching: 42 })).toBe('Exported 42 users');
  });

  it('says that the file was cut off, of how many, and what to do about it', () => {
    const cutOff = { exported: 5000, matching: 5669 };

    expect(wasCutOff(cutOff)).toBe(true);
    expect(exportMessage(cutOff)).toBe(
      'Exported the first 5,000 of 5,669 users. Search or filter the list to export the others.',
    );
  });
});
