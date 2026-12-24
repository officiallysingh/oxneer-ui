/**
 * Users of the real backend, made the way the backend lets a user come to be: a staff user by an
 * administrator and the mail, a participant by registering. Each rule here was found by a refusal.
 */
import { randomBytes } from 'node:crypto';
import { createUser } from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';
import { codeIn, inboxOf, passwordIn, type Inbox } from '../mail';
import { type ApiSession, signedInSession, visitorSession } from '../session';

/** The role of the people who run auctions. */
export const AUCTIONS_ADMIN_ROLE = 'auctions.admin';

/** The mail of every seeded user stays on this machine; the domain does not exist. */
const MAIL_DOMAIN = 'oxneer.test';

export interface SeededUser {
  username: string;
  emailId: string;
  password: string;
  /** Signed in as this user. Signing the user in again ends it. */
  session: ApiSession;
}

export interface NewUser {
  /** The start of the username: lowercase letters, at most one underscore, no dot. */
  namePrefix: string;
  firstName: string;
  lastName: string;
}

interface NewStaffUser extends NewUser {
  /** The name of a role, for example `auctions.admin`. */
  role: string;
}

/**
 * A password the backend takes: 6 to 12 characters with an upper-case letter, a lower-case letter
 * and a digit (BF-00-37). Made anew for each user, never a fixed one.
 */
export function newPassword(): string {
  const sevenRandomCharacters = randomBytes(4).toString('hex').slice(0, 7);
  return `Sd@${sevenRandomCharacters}9Z`;
}

function emailOf(username: string): string {
  return `${username}@${MAIL_DOMAIN}`;
}

async function roleIdOf(administrator: ApiSession, roleName: string): Promise<string> {
  const { data: roles } = await administrator.api.GET('/api/v1/roles');
  const role = roles?.find((candidate) => candidate.name === roleName);
  if (!role?.id) throw new Error(`The backend has no role "${roleName}".`);
  return role.id;
}

interface NewRole {
  /** The start of the role's name: letters, dots, underscores and hyphens, and no digit. */
  namePrefix: string;
  label: string;
  /** The names of the permissions the role holds, for example `security.users.read`. */
  permissions: readonly string[];
}

/**
 * A role with exactly these permissions, for a viewer no seeded role describes. Answers its name,
 * as `seedStaffUser` takes it. Only the superadmin and system users may create roles.
 */
export async function seedRole(
  administrator: ApiSession,
  { namePrefix, label, permissions }: NewRole,
): Promise<string> {
  const { data: known } = await administrator.api.GET('/api/v1/permissions');
  const ids = permissions.map((name) => {
    const id = known?.find((permission) => permission.name === name)?.id;
    if (!id) throw new Error(`The backend has no permission "${name}".`);
    return id;
  });

  const name = uniqueName(namePrefix);
  // A label and a description are unique too, so each run's role carries its name in both.
  const uniqueLabel = `${label} (${name})`;
  await administrator.api.POST('/api/v1/roles', {
    body: {
      name,
      label: uniqueLabel,
      description: `${uniqueLabel}, made by a test run`,
      permissions: ids,
    },
  });
  return name;
}

/**
 * Proves an email with the code mailed to it, as a visitor. For an address no account has yet the
 * backend answers the ticket a registration needs.
 */
async function proveEmail(emailId: string, inbox: Inbox): Promise<string | undefined> {
  const visitor = visitorSession();
  await visitor.api.POST('/api/v1/verification-codes/generate', { body: { subject: emailId } });
  const code = codeIn(await inbox.next('verification code'));
  const { data } = await visitor.api.POST('/api/v1/verification-codes/verify', {
    body: { subject: emailId, code },
  });
  return data?.registrationTicket;
}

/** A staff user before the first sign-in: what the backend mailed is still the password. */
export interface InvitedStaffUser {
  username: string;
  emailId: string;
  mailedPassword: string;
}

/**
 * A staff user as the administrator leaves them: created with a role, the email proved, and the
 * mailed password not replaced yet. The app sends such a user to the password change first.
 */
export async function seedInvitedStaffUser(
  administrator: ApiSession,
  { namePrefix, firstName, lastName, role }: NewStaffUser,
): Promise<InvitedStaffUser> {
  const username = uniqueName(namePrefix);
  const emailId = emailOf(username);
  const inbox = inboxOf(emailId);

  await createUser(administrator.api, {
    username,
    emailId,
    firstName,
    lastName,
    roles: [await roleIdOf(administrator, role)],
  });
  const mailedPassword = passwordIn(await inbox.next('Welcome'));
  await proveEmail(emailId, inbox);
  return { username, emailId, mailedPassword };
}

/**
 * A staff user who can work: the invited user signs in with the mailed password and replaces it,
 * because the app sends a user with a mailed password to the password change and nowhere else.
 */
export async function seedStaffUser(
  administrator: ApiSession,
  newUser: NewStaffUser,
): Promise<SeededUser> {
  const { username, emailId, mailedPassword } = await seedInvitedStaffUser(administrator, newUser);

  const password = newPassword();
  const firstSession = await signedInSession({ username, password: mailedPassword });
  await firstSession.api.PUT('/api/v1/users/me/password', {
    body: { oldPassword: mailedPassword, newPassword: password },
  });

  return { username, emailId, password, session: await signedInSession({ username, password }) };
}

/** A participant: proves an email, registers with the ticket of that proof, signs in. */
export async function seedParticipant({
  namePrefix,
  firstName,
  lastName,
}: NewUser): Promise<SeededUser> {
  const username = uniqueName(namePrefix);
  const emailId = emailOf(username);
  const password = newPassword();

  const registrationTicket = await proveEmail(emailId, inboxOf(emailId));
  if (!registrationTicket)
    throw new Error(`The proof of ${emailId} answered no registration ticket.`);

  await visitorSession().api.POST('/api/v1/users/register', {
    body: { username, emailId, firstName, lastName, password, registrationTicket },
  });

  return { username, emailId, password, session: await signedInSession({ username, password }) };
}
