/** A person's bank accounts, against the answers recorded from the backend. */
import {
  addOwnBankAccount,
  changeOwnBankAccount,
  listBankAccountsOf,
  listBanks,
  listOwnBankAccounts,
  removeOwnBankAccount,
} from '../bank-details';
import { accountClientAnswering } from './recorded';

const OWN = '/api/v1/users/me/bank-details';
const NEW_ACCOUNT = {
  bank: '6b2d2372771e246932865340',
  ifscCode: 'AUBL0123456',
  accountNo: '512345678901',
  cancelCheck: 'data:image/jpeg;base64,AAAA',
  primary: true,
};

const fieldsOf = (refusal: { violations: { field: string }[] }) =>
  refusal.violations.map((violation) => violation.field).sort();

describe('the banks to choose from', () => {
  test('are read without a trailing slash, each with its IFSC prefix', async () => {
    const { api, backend } = accountClientAnswering('banks-200.json');

    const banks = await listBanks(api);

    expect(backend.onlyCall.path).toBe('/api/v1/master/banks');
    expect(banks[0]).toEqual({
      id: expect.any(String),
      name: 'AU Small Finance Bank',
      ifscPrefix: 'AUBL',
    });
  });
});

describe('a person’s own accounts', () => {
  test('none is an empty list', async () => {
    const { api, backend } = accountClientAnswering('bank-details-200-none.json');

    expect(await listOwnBankAccounts(api)).toEqual([]);
    expect(backend.onlyCall.path).toBe(OWN);
  });

  test('each comes with its bank and the address of its cheque image', async () => {
    const { api } = accountClientAnswering('bank-details-200.json');

    const accounts = await listOwnBankAccounts(api);

    expect(accounts.length).toBeGreaterThan(1);
    for (const account of accounts) {
      expect(account.bank.id).toEqual(expect.any(String));
      expect(account.cancelCheckUrl).toMatch(
        /^\/api\/v1\/users\/me\/bank-details\/[0-9a-f]+\/cancel-check\?v=/,
      );
    }
    expect(accounts.filter((account) => account.primary)).toHaveLength(1);
  });

  test('another user’s accounts are read under that user’s name', async () => {
    const { api, backend } = accountClientAnswering('bank-details-200.json');

    await listBankAccountsOf(api, 'asha.rao');

    expect(backend.onlyCall.path).toBe('/api/v1/users/asha.rao/bank-details');
  });
});

describe('addOwnBankAccount', () => {
  test('posts the account and answers its id', async () => {
    const { api, backend } = accountClientAnswering('bank-detail-201.json');

    const saved = await addOwnBankAccount(api, NEW_ACCOUNT);

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe(OWN);
    expect(JSON.parse(backend.onlyCall.body)).toEqual(NEW_ACCOUNT);
    expect(saved.id).toEqual(expect.any(String));
  });

  test('an account without a cheque image or without "primary" is refused at both fields', async () => {
    const { api } = accountClientAnswering('bank-detail-400-not-valid.json');

    const refusal = await addOwnBankAccount(api, NEW_ACCOUNT).catch((problem) => problem);

    expect(fieldsOf(refusal)).toEqual(['cancelCheck', 'primary']);
  });

  test('a cheque image over 300 KB is told at its field, in the platform’s sentence', async () => {
    const { api } = accountClientAnswering('bank-detail-400-cheque-too-large.json');

    const refusal = await addOwnBankAccount(api, NEW_ACCOUNT).catch((problem) => problem);

    expect(refusal.violations).toEqual([
      expect.objectContaining({
        field: 'cancelCheck',
        message:
          'The image of the cancelled cheque must be a JPEG, PNG or WebP image of at most 300 KB',
      }),
    ]);
  });

  test('an account number the person has already is a conflict without a field', async () => {
    const { api } = accountClientAnswering('bank-detail-409-conflict.json');

    await expect(addOwnBankAccount(api, NEW_ACCOUNT)).rejects.toMatchObject({
      status: 409,
      code: 'conflict',
      violations: [],
    });
  });
});

describe('changing and removing an account', () => {
  test('only what is sent changes', async () => {
    const { api, backend } = accountClientAnswering('bank-detail-update-200.json');

    await changeOwnBankAccount(api, '65f0aa', { primary: true });

    expect(backend.onlyCall.method).toBe('PATCH');
    expect(backend.onlyCall.path).toBe(`${OWN}/65f0aa`);
    expect(JSON.parse(backend.onlyCall.body)).toEqual({ primary: true });
  });

  test('an account is removed by its id', async () => {
    const { api, backend } = accountClientAnswering('bank-detail-delete.json');

    await removeOwnBankAccount(api, '65f0aa');

    expect(backend.onlyCall.method).toBe('DELETE');
    expect(backend.onlyCall.path).toBe(`${OWN}/65f0aa`);
  });
});
