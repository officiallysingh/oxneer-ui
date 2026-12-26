import { ApiProblem } from '@oxneer/api';

import { joinRefusalOf } from '../join-problems';

const problem = (status: number, code: string) =>
  new ApiProblem({ status, code, title: 'Conflict', detail: 'The backend’s own sentence' });

describe('a refused join', () => {
  test('of someone who takes part already is news, not a failure', () => {
    expect(joinRefusalOf(problem(409, 'participant-already-exists'))).toEqual({
      kind: 'news',
      text: 'You already take part in this auction.',
    });
  });

  test.each([
    ['auction-entry-closed', 409, 'This auction can no longer be entered: its entry has closed.'],
    [
      'join-auction-not-published',
      409,
      'This auction can’t be joined now: it has ended, or it is not open yet.',
    ],
    [
      'participation-revoked',
      409,
      'Your participation in this auction was revoked, so you can’t join it again.',
    ],
    ['join-auction-not-public', 403, 'This auction is private: you take part in it by invitation.'],
  ])('with %s says its own sentence', (code, status, text) => {
    expect(joinRefusalOf(problem(status, code))).toEqual({ kind: 'refusal', text });
  });

  test('every sentence is its own', () => {
    const codes = [
      'participant-already-exists',
      'auction-entry-closed',
      'join-auction-not-published',
      'participation-revoked',
      'join-auction-not-public',
    ];

    const texts = codes.map((code) => joinRefusalOf(problem(409, code))?.text);

    expect(new Set(texts).size).toBe(codes.length);
  });

  test('with any other code has no words here: the backend’s sentence is said', () => {
    expect(joinRefusalOf(problem(409, 'conflict'))).toBeNull();
    expect(joinRefusalOf(problem(404, 'auction-not-found'))).toBeNull();
    expect(joinRefusalOf(problem(0, 'network-error'))).toBeNull();
  });

  test('is not read from the name of an object’s property', () => {
    expect(joinRefusalOf(problem(409, 'toString'))).toBeNull();
    expect(joinRefusalOf(problem(409, 'constructor'))).toBeNull();
  });

  test('that is no problem of the backend has no words here', () => {
    expect(joinRefusalOf(new Error('boom'))).toBeNull();
    expect(joinRefusalOf(undefined)).toBeNull();
  });
});
