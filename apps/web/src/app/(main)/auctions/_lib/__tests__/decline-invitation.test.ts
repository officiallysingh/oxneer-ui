import { ApiProblem } from '@oxneer/api';

import { declineReasonProblemOf, declineRefusalOf } from '../decline-invitation';

const problem = (status: number, code: string) =>
  new ApiProblem({ status, code, title: 'Conflict', detail: 'The backend’s own sentence' });

describe('the reason of a decline', () => {
  test('is asked for', () => {
    expect(declineReasonProblemOf('')).toBe('Say why you decline.');
    expect(declineReasonProblemOf('   ')).toBe('Say why you decline.');
  });

  test('has 5 to 255 characters, not counting the spaces around it', () => {
    expect(declineReasonProblemOf('Busy')).toBe('Write at least 5 characters.');
    expect(declineReasonProblemOf('  Busy  ')).toBe('Write at least 5 characters.');
    expect(declineReasonProblemOf('Busy.')).toBeNull();
    expect(declineReasonProblemOf('x'.repeat(255))).toBeNull();
    expect(declineReasonProblemOf('x'.repeat(256))).toBe('Write at most 255 characters.');
  });
});

describe('a refused decline', () => {
  test('of an invitation declined before is no failure', () => {
    expect(declineRefusalOf(problem(409, 'invitation-already-declined'))).toEqual({
      kind: 'declined-before',
      text: 'This invitation was declined already.',
    });
  });

  test.each([
    [
      'invitation-code-wrong',
      400,
      'This invitation could not be declined: it was cancelled or sent again since, or the link is not complete. Use the latest invitation email.',
    ],
    [
      'invalid-invitation-status-to-decline',
      409,
      'This invitation can no longer be declined: it was accepted, or it has ended.',
    ],
    ['method-argument-not-valid-exception', 400, 'A reason has 5 to 255 characters.'],
  ])('with %s says its own sentence', (code, status, text) => {
    expect(declineRefusalOf(problem(status, code))).toEqual({ kind: 'refusal', text });
  });

  test('with any other code has no words here: the backend’s sentence is said', () => {
    expect(declineRefusalOf(problem(409, 'conflict'))).toBeNull();
    expect(declineRefusalOf(problem(0, 'network-error'))).toBeNull();
    expect(declineRefusalOf(new Error('no problem'))).toBeNull();
  });
});
