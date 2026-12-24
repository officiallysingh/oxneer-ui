import type { SessionInfo } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import {
  displayNameOf,
  hasChange,
  initialsOf,
  profileChangeOf,
  profileRules,
  profileValuesOf,
  type ProfileValues,
} from '../profile-form';

const PARTICIPANT = recordedAnswer('181-me-participant.json').body as SessionInfo;
const SAVED: ProfileValues = {
  firstName: 'Asha',
  lastName: 'Rao',
  mobileNo: '9876543210',
  profilePicture: null,
};

function messagesOf(values: ProfileValues, saved = SAVED): Record<string, string> {
  const judged = profileRules(saved).safeParse(values);
  if (judged.success) return {};
  const messages: Record<string, string> = {};
  for (const issue of judged.error.issues) messages[String(issue.path[0])] ??= issue.message;
  return messages;
}

describe('profileValuesOf', () => {
  test('starts from what the backend holds, with the saved picture left alone', () => {
    const values = profileValuesOf({ ...PARTICIPANT, firstName: 'Asha', lastName: 'Rao' });

    expect(values).toMatchObject({ firstName: 'Asha', lastName: 'Rao', profilePicture: null });
  });

  test('a person without a name or a mobile number has empty fields', () => {
    const values = profileValuesOf({
      ...PARTICIPANT,
      firstName: null,
      lastName: undefined,
      mobileNo: null,
    });

    expect(values).toEqual({ firstName: '', lastName: '', mobileNo: '', profilePicture: null });
  });
});

describe('profileRules', () => {
  test('an unchanged form has nothing to say', () => {
    expect(messagesOf(SAVED)).toEqual({});
  });

  test.each([
    ['', 'First name is required'],
    ['A', 'First name needs at least 2 letters'],
    ['Asha2', 'Use letters only, with one space between names'],
  ])('a changed first name "%s" is told its rule', (firstName, message) => {
    expect(messagesOf({ ...SAVED, firstName })).toEqual({ firstName: message });
  });

  test('a mobile number must be an Indian one', () => {
    expect(messagesOf({ ...SAVED, mobileNo: '12345' })).toEqual({
      mobileNo: 'Enter a valid 10-digit Indian mobile number.',
    });
  });

  test('a saved mobile number cannot be taken away', () => {
    expect(messagesOf({ ...SAVED, mobileNo: ' ' })).toEqual({
      mobileNo: 'A mobile number can be replaced, but not removed',
    });
  });

  test('no mobile number is fine for a person who has none', () => {
    expect(messagesOf({ ...SAVED, mobileNo: '' }, { ...SAVED, mobileNo: '' })).toEqual({});
  });

  test('what was saved before a rule existed is not judged until it is changed', () => {
    const old = { ...SAVED, firstName: '', lastName: 'R' };

    expect(messagesOf({ ...old, mobileNo: '9876543211' }, old)).toEqual({});
    expect(messagesOf({ ...old, lastName: 'X' }, old)).toEqual({
      lastName: 'Last name needs at least 2 letters',
    });
  });
});

describe('profileChangeOf', () => {
  test('nothing changed is an empty change', () => {
    const change = profileChangeOf({ ...SAVED, firstName: ' Asha ' }, SAVED);

    expect(change).toEqual({});
    expect(hasChange(change)).toBe(false);
  });

  test('only what differs is sent, trimmed', () => {
    const change = profileChangeOf(
      { ...SAVED, lastName: ' Rao Iyer ', mobileNo: '9876543211' },
      SAVED,
    );

    expect(change).toEqual({ lastName: 'Rao Iyer', mobileNo: '9876543211' });
    expect(hasChange(change)).toBe(true);
  });

  test('a chosen picture is sent as it is', () => {
    const picture = 'data:image/jpeg;base64,AAAA';

    expect(profileChangeOf({ ...SAVED, profilePicture: picture }, SAVED)).toEqual({
      profilePicture: picture,
    });
  });

  test('a picture taken away is sent as an empty text', () => {
    expect(profileChangeOf({ ...SAVED, profilePicture: '' }, SAVED)).toEqual({
      profilePicture: '',
    });
  });
});

describe('names for showing', () => {
  test('the full name, or the username without one', () => {
    expect(displayNameOf({ ...PARTICIPANT, firstName: 'Asha', lastName: 'Rao' })).toBe('Asha Rao');
    expect(displayNameOf({ ...PARTICIPANT, firstName: 'Asha', lastName: null })).toBe('Asha');
    expect(displayNameOf({ ...PARTICIPANT, firstName: null, lastName: null })).toBe(
      PARTICIPANT.username,
    );
  });

  test('initials for the picture’s place', () => {
    expect(initialsOf('asha', ' rao')).toBe('AR');
    expect(initialsOf('', '')).toBeUndefined();
  });
});
