/**
 * What lets several checkouts of this repo run their journeys side by side against one backend
 * (plans/ui/README.md, "Running the lanes"): the one session of the seeded administrator, and a
 * mailed link opened on the run's own app.
 */
import { expect, test } from './support/fixtures';
import { inboxOf, linkIn, onThisApp } from './support/mail';
import { seededAdministratorSession } from './support/session';

const SESSION_COOKIE = 'JSESSIONID';

function sessionCookieOf(session: { cookies: { entries(): Iterable<[string, string]> } }) {
  return new Map(session.cookies.entries()).get(SESSION_COOKIE);
}

test('whoever asks for the seeded administrator gets the one session, also when two ask at once', async ({
  seededAdministrator,
}) => {
  const [first, second] = await Promise.all([
    seededAdministratorSession(),
    seededAdministratorSession(),
  ]);

  expect(sessionCookieOf(first)).toEqual(expect.any(String));
  expect(sessionCookieOf(second)).toBe(sessionCookieOf(first));
  // Nobody was signed in anew: the worker's own session is that one too.
  expect(sessionCookieOf(seededAdministrator)).toBe(sessionCookieOf(first));
});

test('a link of a mail is opened on the app of this run, whatever address the backend wrote', () => {
  expect(onThisApp('http://localhost:3000/invitations/abc?decision=accept#terms')).toBe(
    '/invitations/abc?decision=accept#terms',
  );
  expect(onThisApp('https://oxneer.example/sign-in')).toBe('/sign-in');
  expect(onThisApp('http://localhost:3000')).toBe('/');
});

test('the links of a mail the backend sent are read, and lead into this app', async ({
  page,
  visitor,
  baseURL,
}) => {
  const address = `e2e.lanes.${Date.now()}@oxneer.test`;
  const inbox = inboxOf(address);

  await visitor.api.POST('/api/v1/verification-codes/generate', { body: { subject: address } });

  const mail = await inbox.next('verification code');
  // The backend names the UI by its one configured address, never by this run's.
  const link = linkIn(mail, 'http://localhost:3000');
  await page.goto(onThisApp(link));

  expect(new URL(page.url()).origin).toBe(new URL(baseURL ?? '').origin);
});
