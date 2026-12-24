import { newEmailRules } from '../email-change';

function messageFor(typed: string): string | null {
  const judged = newEmailRules('asha.rao@example.com').safeParse({ emailId: typed });
  return judged.success ? null : (judged.error.issues[0]?.message ?? null);
}

describe('newEmailRules', () => {
  test.each([
    ['', 'Enter the new email'],
    ['   ', 'Enter the new email'],
    ['asha.new', 'Enter a valid email address'],
    ['asha new@example.com', 'Enter a valid email address'],
    ['asha.rao@example.com', 'This is your email already'],
    [' Asha.Rao@Example.com ', 'This is your email already'],
  ])('"%s" is told "%s"', (typed, message) => {
    expect(messageFor(typed)).toBe(message);
  });

  test('another address passes, trimmed', () => {
    const judged = newEmailRules('asha.rao@example.com').parse({
      emailId: ' asha.new@example.com ',
    });

    expect(judged.emailId).toBe('asha.new@example.com');
  });
});
