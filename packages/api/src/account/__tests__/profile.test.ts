/** A person's own details, against the answers recorded from the backend. */
import { updateOwnProfile } from '../profile';
import { accountClientAnswering } from './recorded';

const fieldsOf = (refusal: { violations: { field: string }[] }) =>
  refusal.violations.map((violation) => violation.field).sort();

describe('updateOwnProfile', () => {
  test('patches the person’s own account with what changed', async () => {
    const { api, backend } = accountClientAnswering('profile-200.json');

    await updateOwnProfile(api, { firstName: 'Asha', lastName: 'Rao' });

    expect(backend.onlyCall.method).toBe('PATCH');
    expect(backend.onlyCall.path).toBe('/api/v1/users/me');
    expect(JSON.parse(backend.onlyCall.body)).toEqual({ firstName: 'Asha', lastName: 'Rao' });
  });

  test('a mobile number another account has is a conflict that names no field', async () => {
    const { api } = accountClientAnswering('profile-mobile-taken.json');

    const refusal = await updateOwnProfile(api, { mobileNo: '9876543210' }).catch(
      (problem) => problem,
    );

    expect(refusal).toMatchObject({ status: 409, code: 'conflict' });
    expect(refusal.violations).toEqual([]);
  });

  test('broken rules come with their fields', async () => {
    const { api } = accountClientAnswering('profile-400-not-valid.json');

    const refusal = await updateOwnProfile(api, { firstName: 'A1' }).catch((problem) => problem);

    expect(new Set(fieldsOf(refusal))).toEqual(new Set(['firstName', 'lastName', 'mobileNo']));
  });

  test('an empty mobile number is refused: none can be taken away', async () => {
    const { api } = accountClientAnswering('profile-400-empty-mobile.json');

    const refusal = await updateOwnProfile(api, { mobileNo: '' }).catch((problem) => problem);

    expect(fieldsOf(refusal)).toEqual(['mobileNo']);
  });

  test.each(['profile-400-picture-too-large.json', 'profile-400-picture-kind.json'])(
    'a picture the platform does not take is told at its field, in its sentence (%s)',
    async (file) => {
      const { api } = accountClientAnswering(file);

      const refusal = await updateOwnProfile(api, { profilePicture: 'data:…' }).catch(
        (problem) => problem,
      );

      expect(refusal.violations).toEqual([
        expect.objectContaining({
          field: 'profilePicture',
          message: 'The profile picture must be a JPEG, PNG or WebP image of at most 100 KB',
        }),
      ]);
    },
  );
});
