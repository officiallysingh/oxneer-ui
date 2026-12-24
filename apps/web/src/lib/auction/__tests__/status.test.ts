import { isFinalStatus } from '../status';

describe('isFinalStatus', () => {
  test.each(['SETTLED', 'CANCELLED', 'FAILED', 'UNFULFILLED'] as const)(
    '%s never changes again',
    (status) => {
      expect(isFinalStatus(status)).toBe(true);
    },
  );

  test.each(['DRAFT', 'SCHEDULED', 'PUBLISHED', 'LIVE', 'CLOSED', 'AWARDED'] as const)(
    '%s can still move',
    (status) => {
      expect(isFinalStatus(status)).toBe(false);
    },
  );
});
