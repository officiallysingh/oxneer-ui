/** The calls that change the platform's banks, against the answers recorded from the backend. */
import { createBank, deleteBank, updateBank } from '../banks';
import { masterClientAnswering } from './recorded';

const BANK = '6b2f731c847646b18de52291';

test('a bank is created at the path without a trailing slash, and answers its id', async () => {
  const { api, backend } = masterClientAnswering('bank-create-201.json');

  const created = await createBank(api, { name: 'Lane Fifty Recorded Bank', ifscPrefix: 'ZQZR' });

  expect(backend.onlyCall.method).toBe('POST');
  expect(backend.onlyCall.path).toBe('/api/v1/master/banks');
  expect(created.id).toBe(BANK);
});

test('a name another bank has, whatever the case, is a conflict that names no field', async () => {
  const { api } = masterClientAnswering('bank-create-409-name.json');

  const refusal = createBank(api, { name: 'lane fifty recorded bank', ifscPrefix: 'ZQZS' });

  await expect(refusal).rejects.toMatchObject({
    status: 409,
    code: 'conflict',
    detail: 'A bank with this name already exists',
    violations: [],
  });
});

test('a prefix another bank has is a conflict too, told apart only by its sentence', async () => {
  const { api } = masterClientAnswering('bank-create-409-prefix.json');

  const refusal = createBank(api, { name: 'Lane Fifty Other Bank', ifscPrefix: 'ZQZR' });

  await expect(refusal).rejects.toMatchObject({
    status: 409,
    code: 'conflict',
    detail: 'A bank with this IFSC prefix already exists',
  });
});

test('a name with a digit and a prefix that is not four capitals are refused at their fields', async () => {
  const { api } = masterClientAnswering('bank-create-400.json');

  const refusal = createBank(api, { name: 'Bank 2', ifscPrefix: 'zq1' });

  await expect(refusal).rejects.toHaveProperty(
    'violations',
    expect.arrayContaining([
      { field: 'name', message: 'must match "^[a-zA-Z &.()-]+$"' },
      expect.objectContaining({ field: 'ifscPrefix' }),
    ]),
  );
});

test('a change sends only what changes; a change of nothing is refused', async () => {
  const { api, backend } = masterClientAnswering(
    'bank-patch-200.json',
    'bank-patch-400-empty.json',
  );

  await updateBank(api, BANK, { name: 'Lane Fifty Renamed Bank' });
  const changes = backend.requests.filter((request) => request.method === 'PATCH');
  expect(changes.map((request) => request.path)).toEqual([`/api/v1/master/banks/${BANK}`]);
  expect(JSON.parse(changes[0]?.body ?? '')).toEqual({ name: 'Lane Fifty Renamed Bank' });

  await expect(updateBank(api, BANK, {})).rejects.toMatchObject({
    status: 400,
    code: 'empty-update-request',
  });
});

test('a delete of a bank that is gone says so', async () => {
  const { api } = masterClientAnswering('bank-delete-200.json', 'bank-delete-404.json');

  await deleteBank(api, BANK);

  await expect(deleteBank(api, BANK)).rejects.toMatchObject({
    status: 404,
    code: 'bank-not-found',
  });
});
