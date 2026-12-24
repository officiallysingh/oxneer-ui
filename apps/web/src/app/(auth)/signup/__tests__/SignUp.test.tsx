import {
  availabilityOf,
  getSession,
  problemOfAnswer,
  registerAccount,
  sendVerificationCode,
  signIn,
  verifyEmailCode,
  type SessionInfo,
} from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { TooltipProvider } from '@oxneer/ui';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { prepareJsdomForCodeEntry } from '@/components/auth/testing/code-entry-in-jsdom';
import { createQueryClient, takeSignInNotice } from '@/lib/query-client';

import { SignUp } from '../_components/SignUp';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  availabilityOf: jest.fn(),
  getSession: jest.fn(),
  registerAccount: jest.fn(),
  sendVerificationCode: jest.fn(),
  signIn: jest.fn(),
  verifyEmailCode: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const replace = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(''),
}));

const readSession = jest.mocked(getSession);
const sendCode = jest.mocked(sendVerificationCode);
const verify = jest.mocked(verifyEmailCode);
const register = jest.mocked(registerAccount);
const askAvailability = jest.mocked(availabilityOf);
const signInWithPassword = jest.mocked(signIn);

const EMAIL = 'asha.rao@example.com';
const TICKET = 'a-ticket';
const TYPED_PASSWORD = 'Example1';
const NOT_SIGNED_IN = recordedAnswer('189-me-not-signed-in.json');
const PARTICIPANT = recordedAnswer('181-me-participant.json').body as SessionInfo;

function refused(status: number, code: string, detail: string, violations: unknown[] = []) {
  return problemOfAnswer(status, { status, code, title: 'Refused', detail, violations });
}

let client: QueryClient;

beforeAll(prepareJsdomForCodeEntry);

beforeEach(() => {
  client = createQueryClient(() => ({
    sessionEnded: jest.fn(),
    notSignedIn: jest.fn(),
    passwordChangeRequired: jest.fn(),
    accessDenied: jest.fn(),
    changedAtTheSameMoment: jest.fn(),
  }));
  window.sessionStorage.clear();
  readSession.mockRejectedValue(problemOfAnswer(NOT_SIGNED_IN.status, NOT_SIGNED_IN.body));
  sendCode.mockResolvedValue(undefined);
  verify.mockResolvedValue({ registrationTicket: TICKET });
  askAvailability.mockResolvedValue('free');
  register.mockResolvedValue({ id: 'u1', etag: '"0"' });
  // Signing in opens the session: from then on it can be read.
  signInWithPassword.mockImplementation(async () => {
    readSession.mockResolvedValue(PARTICIPANT);
    return {
      authenticationMode: 'FORM_LOGIN',
      authenticated: true,
      username: 'asha.rao',
      promptChangePassword: false,
    };
  });
});

afterEach(() => {
  client.clear();
  jest.clearAllMocks();
});

function renderSignUp() {
  render(
    <QueryClientProvider client={client}>
      {/* The app's root layout provides the tooltips (the username's rules). */}
      <TooltipProvider>
        <SignUp />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

async function proveEmail(email = EMAIL) {
  const field = screen.getByLabelText('Email');
  await userEvent.clear(field);
  await userEvent.type(field, email);
  await userEvent.click(screen.getByRole('button', { name: 'Send code' }));
  await userEvent.type(await screen.findByLabelText('Code from the email'), '482913');
  await userEvent.click(screen.getByRole('button', { name: 'Verify email' }));
}

interface Details {
  firstName?: string;
  lastName?: string;
  username?: string;
  mobileNo?: string;
  password?: string;
}

async function typeDetails({
  firstName = 'Asha',
  lastName = 'Rao',
  username = 'asha.rao',
  mobileNo = '',
  password = TYPED_PASSWORD,
}: Details = {}) {
  await userEvent.type(await screen.findByLabelText(/^First name/), firstName);
  await userEvent.type(screen.getByLabelText(/^Last name/), lastName);
  await userEvent.type(screen.getByRole('textbox', { name: /^Username/ }), username);
  if (mobileNo) await userEvent.type(screen.getByLabelText(/^Mobile number/), mobileNo);
  await userEvent.type(screen.getByLabelText(/^Password/), password);
}

const createAccount = () => userEvent.click(screen.getByRole('button', { name: 'Create account' }));
/** The availability check waits until the typing has stopped. */
const AFTER_TYPING = { timeout: 3000 };

describe('signing up', () => {
  test('the email is proven by its code first; no details are asked before', async () => {
    renderSignUp();

    expect(screen.queryByLabelText(/^Username/)).not.toBeInTheDocument();
    await proveEmail();

    expect(sendCode).toHaveBeenCalledWith(expect.anything(), EMAIL);
    expect(verify).toHaveBeenCalledWith(expect.anything(), { email: EMAIL, code: '482913' });
    expect(await screen.findByLabelText(/^First name/)).toBeInTheDocument();
    // The proven email is shown and cannot be changed here.
    expect(screen.getByLabelText('Email')).toHaveValue(EMAIL);
    expect(screen.getByLabelText('Email')).toHaveAttribute('readonly');
  });

  test('the ticket of the proven email goes into the registration, and the person is signed in', async () => {
    renderSignUp();
    await proveEmail();
    await typeDetails({ mobileNo: '9876543210' });
    await screen.findByLabelText('Username is available', undefined, AFTER_TYPING);

    await createAccount();

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(register).toHaveBeenCalledWith(expect.anything(), {
      username: 'asha.rao',
      emailId: EMAIL,
      firstName: 'Asha',
      lastName: 'Rao',
      mobileNo: '9876543210',
      password: TYPED_PASSWORD,
      registrationTicket: TICKET,
    });
    // Registering opens no session: the page signs in with the password just chosen.
    expect(signInWithPassword).toHaveBeenCalledWith(expect.anything(), {
      username: 'asha.rao',
      password: TYPED_PASSWORD,
    });
  });

  test('no mobile number: none is sent, and no code is ever asked for one', async () => {
    renderSignUp();
    await proveEmail();
    await typeDetails();

    await createAccount();

    await waitFor(() => expect(register).toHaveBeenCalled());
    expect(register.mock.calls[0]?.[1]).not.toHaveProperty('mobileNo');
    expect(sendCode).toHaveBeenCalledTimes(1);
  });

  test('an email that has an account is told, with the way to sign in', async () => {
    verify.mockResolvedValue({ registrationTicket: null });
    renderSignUp();

    await proveEmail();

    expect(await screen.findByRole('status')).toHaveTextContent(
      'This email already has an account.',
    );
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/sign-in');
    expect(screen.queryByLabelText(/^Username/)).not.toBeInTheDocument();
  });

  test.each([
    ['taken', 'This username is taken'],
    ['reserved', 'This username is not available'],
  ] as const)(
    'a %s username is told while typing, and is not sent',
    async (availability, sentence) => {
      askAvailability.mockImplementation(async (_api, query) =>
        query.username ? availability : 'free',
      );
      renderSignUp();
      await proveEmail();
      await typeDetails();

      expect(await screen.findByText(sentence, undefined, AFTER_TYPING)).toBeInTheDocument();
      expect(askAvailability).toHaveBeenCalledWith(expect.anything(), { username: 'asha.rao' });
      await createAccount();

      expect(register).not.toHaveBeenCalled();
    },
  );

  test('a mobile number somebody has is told while typing', async () => {
    askAvailability.mockImplementation(async (_api, query) => (query.mobileNo ? 'taken' : 'free'));
    renderSignUp();
    await proveEmail();
    await typeDetails({ mobileNo: '9876543210' });

    expect(
      await screen.findByText('This mobile number is already registered', undefined, AFTER_TYPING),
    ).toBeInTheDocument();
    await createAccount();

    expect(register).not.toHaveBeenCalled();
  });

  test('a broken rule is told in words and nothing is sent', async () => {
    renderSignUp();
    await proveEmail();
    await typeDetails({ password: 'short' });

    await createAccount();

    expect(await screen.findByText(/^Password must be/)).toBeInTheDocument();
    expect(register).not.toHaveBeenCalled();
  });

  test('an expired proof: back to the email, which is verified again, with what was typed kept', async () => {
    register.mockRejectedValueOnce(
      refused(
        400,
        'registration-ticket-invalid',
        'The email address of this registration is not verified',
      ),
    );
    renderSignUp();
    await proveEmail();
    await typeDetails();
    await createAccount();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your email verification has expired. Verify it again.',
    );
    expect(screen.getByLabelText('Email')).toHaveValue(EMAIL);
    expect(screen.queryByLabelText(/^Username/)).not.toBeInTheDocument();

    verify.mockResolvedValue({ registrationTicket: 'a-second-ticket' });
    await userEvent.click(screen.getByRole('button', { name: 'Send code' }));
    await userEvent.type(await screen.findByLabelText('Code from the email'), '482913');
    await userEvent.click(screen.getByRole('button', { name: 'Verify email' }));

    expect(await screen.findByRole('textbox', { name: /^Username/ })).toHaveValue('asha.rao');
    expect(screen.getByLabelText(/^First name/)).toHaveValue('Asha');
    await createAccount();

    await waitFor(() => expect(register).toHaveBeenCalledTimes(2));
    expect(register.mock.calls[1]?.[1]).toMatchObject({ registrationTicket: 'a-second-ticket' });
  });

  test('a duplicate the backend refuses without a field is named by asking what is taken', async () => {
    register.mockRejectedValueOnce(
      refused(409, 'conflict', 'The request conflicts with existing data'),
    );
    renderSignUp();
    await proveEmail();
    await typeDetails();
    await screen.findByLabelText('Username is available', undefined, AFTER_TYPING);
    // Somebody took the name between the check and the registration.
    askAvailability.mockResolvedValue('taken');

    await createAccount();

    expect(await screen.findByText('This username is taken')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  test('a reserved username refused by the registration is told at its field', async () => {
    askAvailability.mockRejectedValue(new TypeError('fetch failed'));
    register.mockRejectedValueOnce(
      refused(400, 'username-reserved', 'Cannot create a user with this username'),
    );
    renderSignUp();
    await proveEmail();
    await typeDetails({ username: 'system' });

    await createAccount();

    expect(await screen.findByText('This username is not available')).toBeInTheDocument();
  });

  test('a value the backend refuses is shown at its field', async () => {
    register.mockRejectedValueOnce(
      refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
        {
          code: '400',
          message: 'must not be a common password',
          details: 'Invalid value for property password',
        },
      ]),
    );
    renderSignUp();
    await proveEmail();
    await typeDetails();

    await createAccount();

    expect(await screen.findByText('must not be a common password')).toBeInTheDocument();
    // The proof is kept: the person corrects and sends again.
    expect(screen.getByRole('textbox', { name: /^Username/ })).toHaveValue('asha.rao');
  });

  test('registered, but the sign-in did not work: the sign-in page says the account is ready', async () => {
    signInWithPassword.mockRejectedValue(new TypeError('fetch failed'));
    renderSignUp();
    await proveEmail();
    await typeDetails();

    await createAccount();

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/sign-in'));
    expect(takeSignInNotice()).toBe('Your account is ready. Sign in to continue.');
  });

  test('someone who is signed in already is sent on', async () => {
    readSession.mockResolvedValue(PARTICIPANT);
    renderSignUp();

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
  });
});
