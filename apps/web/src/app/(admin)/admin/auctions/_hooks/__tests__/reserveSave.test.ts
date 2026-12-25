/** @jest-environment node */
import { addPolicy, deletePolicy, listPolicies, updatePolicy } from '@oxneer/api';

import { initialWizardState, type BasicsState } from '../../_lib/wizard/types';
import { saveReservePrice } from '../reserveSave';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  listPolicies: jest.fn(),
  addPolicy: jest.fn(),
  updatePolicy: jest.fn(),
  deletePolicy: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const AUCTION = '65f014c3e9dc326dd15edef7';
const POLICY = '65f014c3e9dc326dd15edef8';
const SAVED = {
  id: POLICY,
  type: { RESERVE_PRICE_POLICY: 'Reserve Price Policy' },
  basis: { AMOUNT_BASED: 'Amount Based' },
  value: 5000,
  visibility: { HIDDEN: 'Hidden' },
};

const basics = (patch: Partial<BasicsState>): BasicsState => ({
  ...initialWizardState.basics,
  direction: 'FORWARD',
  openingPrice: '45000',
  reserveEnabled: true,
  reserveAmount: '50000',
  ...patch,
});

/** The wizard's save: it hands the version it holds to the write. */
const save = jest.fn(async (write: (ifMatch: string) => Promise<unknown>) => write('"7"'));

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(addPolicy).mockResolvedValue({ id: POLICY, etag: '"8"' });
  jest.mocked(updatePolicy).mockResolvedValue({ etag: '"8"' });
  jest.mocked(deletePolicy).mockResolvedValue({ etag: '"8"' });
});

function savedReserveIs(policies: unknown[]): void {
  jest.mocked(listPolicies).mockResolvedValue(policies as never);
}

test('the saved reserve is read by its kind before anything is written', async () => {
  savedReserveIs([]);

  await saveReservePrice(save as never, AUCTION, basics({}));

  expect(listPolicies).toHaveBeenCalledWith({}, AUCTION, 'RESERVE_PRICE_POLICY');
});

test('none saved: the reserve is added as a margin on the opening price', async () => {
  savedReserveIs([]);

  await saveReservePrice(save as never, AUCTION, basics({}));

  expect(addPolicy).toHaveBeenCalledWith(
    {},
    AUCTION,
    expect.objectContaining({ type: 'RESERVE_PRICE_POLICY', basis: 'AMOUNT_BASED', value: 5000 }),
  );
  expect(save).toHaveBeenCalledTimes(1);
});

test('one saved and another price typed: it is changed under its id, with the wizard’s version', async () => {
  savedReserveIs([SAVED]);

  await saveReservePrice(save as never, AUCTION, basics({ reserveAmount: '52000' }));

  expect(updatePolicy).toHaveBeenCalledWith(
    {},
    AUCTION,
    POLICY,
    expect.objectContaining({ value: 7000 }),
    '"7"',
  );
  expect(addPolicy).not.toHaveBeenCalled();
});

test('one saved and the reserve switched off: it is removed', async () => {
  savedReserveIs([SAVED]);

  await saveReservePrice(save as never, AUCTION, basics({ reserveEnabled: false }));

  expect(deletePolicy).toHaveBeenCalledWith({}, AUCTION, POLICY);
});

test('the saved reserve is what the form holds: nothing is written', async () => {
  savedReserveIs([SAVED]);

  await saveReservePrice(save as never, AUCTION, basics({}));

  expect(save).not.toHaveBeenCalled();
});

test('a refusal of the write reaches the caller', async () => {
  savedReserveIs([]);
  const refusal = new Error('refused');
  jest.mocked(addPolicy).mockRejectedValue(refusal);

  await expect(saveReservePrice(save as never, AUCTION, basics({}))).rejects.toBe(refusal);
});
