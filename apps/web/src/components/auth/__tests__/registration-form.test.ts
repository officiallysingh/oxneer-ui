import {
  NO_DETAILS,
  registrationOf,
  registrationRules,
  sentenceOfAvailability,
  type RegistrationValues,
} from '../registration-form';

const ASHA: RegistrationValues = {
  firstName: 'Asha',
  lastName: 'Rao',
  username: 'asha.rao',
  mobileNo: '',
  password: 'Example1',
};

function refusalOf(values: RegistrationValues): Record<string, string> {
  const checked = registrationRules.safeParse(values);
  if (checked.success) return {};
  // The first broken rule of a field is the one the form shows.
  const firstOfField: Record<string, string> = {};
  for (const issue of checked.error.issues) firstOfField[String(issue.path[0])] ??= issue.message;
  return firstOfField;
}

describe('registrationRules', () => {
  test('a person without a mobile number passes', () => {
    expect(refusalOf(ASHA)).toEqual({});
  });

  test('an empty form names every required field in a sentence', () => {
    expect(refusalOf(NO_DETAILS)).toEqual({
      firstName: 'First name is required',
      lastName: 'Last name is required',
      username: 'Choose a username',
      password: 'Choose a password',
    });
  });

  test.each([
    ['firstName', 'A', 'First name needs at least 2 letters'],
    ['lastName', 'Rao 2', 'Use letters only, with one space between names'],
    ['username', 'Asha Rao', /^Username must be/],
    ['mobileNo', '12345', /10-digit/],
    ['password', 'short', /^Password must be/],
  ] as const)(
    '%s "%s" is refused in words, before the backend sees it',
    (field, value, sentence) => {
      expect(refusalOf({ ...ASHA, [field]: value })[field]).toMatch(sentence);
    },
  );

  test('a ten-digit mobile number passes', () => {
    expect(refusalOf({ ...ASHA, mobileNo: '9876543210' })).toEqual({});
  });
});

describe('registrationOf', () => {
  const proof = { email: 'asha.rao@example.com', registrationTicket: 'a-ticket' };

  test('the proven email and its ticket go with what was typed', () => {
    expect(registrationOf({ ...ASHA, mobileNo: '9876543210' }, proof)).toEqual({
      username: 'asha.rao',
      emailId: 'asha.rao@example.com',
      firstName: 'Asha',
      lastName: 'Rao',
      mobileNo: '9876543210',
      password: 'Example1',
      registrationTicket: 'a-ticket',
    });
  });

  test('no mobile number is left out: the backend refuses an empty one', () => {
    expect(registrationOf(ASHA, proof)).not.toHaveProperty('mobileNo');
  });

  test('a picture goes with the person, and none is no field', () => {
    const picture = 'data:image/png;base64,iVBORw0KGgo=';
    expect(registrationOf(ASHA, proof, picture)).toMatchObject({ profilePicture: picture });
    expect(registrationOf(ASHA, proof, null)).not.toHaveProperty('profilePicture');
  });

  test('spaces around the names are not sent', () => {
    const typed = { ...ASHA, firstName: ' Asha ', username: ' asha.rao ' };
    expect(registrationOf(typed, proof)).toMatchObject({ firstName: 'Asha', username: 'asha.rao' });
  });
});

describe('sentenceOfAvailability', () => {
  test.each([
    ['username', 'taken', 'This username is taken'],
    ['username', 'reserved', 'This username is not available'],
    ['mobileNo', 'taken', 'This mobile number is already registered'],
  ] as const)('%s %s', (field, availability, sentence) => {
    expect(sentenceOfAvailability(field, availability)).toBe(sentence);
  });

  test.each(['idle', 'checking', 'free'] as const)('nothing to say while it is %s', (state) => {
    expect(sentenceOfAvailability('username', state)).toBeNull();
  });
});
