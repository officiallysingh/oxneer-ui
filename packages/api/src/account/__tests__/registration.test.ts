/** A person's own registration, against the answers recorded from the backend. */
import { availabilityOf, registerAccount, type Registration } from '../registration';
import { accountClientAnswering } from './recorded';

const ASHA: Registration = {
  username: 'asha.rao',
  emailId: 'asha.rao@example.com',
  firstName: 'Asha',
  lastName: 'Rao',
  password: 'Example1',
  registrationTicket: 'pV3nRegistrationTicketOf43CharactersAsRecorded0',
};

describe('registerAccount', () => {
  test('sends the person and the ticket of the proven email, and answers the new id', async () => {
    const { api, backend } = accountClientAnswering('register-201.json');

    const created = await registerAccount(api, ASHA);

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe('/api/v1/users/register');
    expect(JSON.parse(backend.onlyCall.body)).toEqual(ASHA);
    expect(created.id).toMatch(/^[0-9a-f]{24}$/);
  });

  test.each([
    ['register-400-ticket-invalid.json', 400, 'registration-ticket-invalid'],
    ['register-400-username-reserved.json', 400, 'username-reserved'],
    ['register-409-username-taken.json', 409, 'conflict'],
  ])('throws the refusal of %s', async (file, status, code) => {
    const { api } = accountClientAnswering(file);

    await expect(registerAccount(api, ASHA)).rejects.toMatchObject({ status, code });
  });

  test('a refused value comes with its field', async () => {
    const { api } = accountClientAnswering('register-400-not-valid.json');

    const refusal = await registerAccount(api, ASHA).catch((problem) => problem);

    expect(refusal.code).toBe('method-argument-not-valid-exception');
    expect(
      refusal.violations.map((violation: { field: string }) => violation.field).sort(),
    ).toEqual(['firstName', 'mobileNo', 'password']);
  });
});

describe('availabilityOf', () => {
  test('asks about one value, in the body', async () => {
    const { api, backend } = accountClientAnswering('availability-200-free.json');

    const availability = await availabilityOf(api, { username: 'asha.rao' });

    expect(backend.onlyCall.path).toBe('/api/v1/users/availability');
    expect(JSON.parse(backend.onlyCall.body)).toEqual({ username: 'asha.rao' });
    expect(availability).toBe('free');
  });

  test('a value somebody has is taken', async () => {
    const { api } = accountClientAnswering('availability-200-taken.json');

    expect(await availabilityOf(api, { mobileNo: '9876543210' })).toBe('taken');
  });

  test('a username nobody may have is reserved, not a failure', async () => {
    const { api } = accountClientAnswering('availability-400-username-reserved.json');

    expect(await availabilityOf(api, { username: 'system' })).toBe('reserved');
  });

  test('any other refusal is thrown', async () => {
    const { api } = accountClientAnswering('register-400-not-valid.json');

    await expect(availabilityOf(api, { username: 'Bad Name' })).rejects.toMatchObject({
      code: 'method-argument-not-valid-exception',
    });
  });
});
