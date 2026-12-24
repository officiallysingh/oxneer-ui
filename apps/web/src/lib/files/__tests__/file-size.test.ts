import type { StoredFile } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import { formatFileSize, formatStoredSize } from '../file-size';

describe('formatFileSize', () => {
  test.each([
    [0, '0 B'],
    [157, '157 B'],
    [1023, '1023 B'],
    [1024, '1 KB'],
    [12_700, '12.4 KB'],
    [100 * 1024, '100 KB'],
    [1_048_576, '1 MB'],
    [1_471_213, '1.4 MB'],
    [10 * 1_048_576, '10 MB'],
  ])('%d bytes is %s', (bytes, words) => {
    expect(formatFileSize(bytes)).toBe(words);
  });
});

describe('formatStoredSize', () => {
  test('reads the size a recorded workflow file carries', () => {
    const file = recordedAnswer('205-workflow-file.json').body as StoredFile;

    expect(file.size).toBe('595B');
    expect(formatStoredSize(file.size)).toBe('595 B');
  });

  test('writes a large one in the unit that fits', () => {
    expect(formatStoredSize('1471213B')).toBe('1.4 MB');
  });

  test('gives nothing for a file whose read carries no size, as in an auction’s list', () => {
    const [file] = recordedAnswer('197-files-list.json').body as StoredFile[];

    expect(formatStoredSize(file?.size)).toBeNull();
  });

  test.each(['1.4 MB', '12 kB', 'large'])(
    'shows a size in another form (%s) as it comes',
    (size) => {
      expect(formatStoredSize(size)).toBe(size);
    },
  );
});
