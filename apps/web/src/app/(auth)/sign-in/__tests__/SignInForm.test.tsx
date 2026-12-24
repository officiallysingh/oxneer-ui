import { getSession, problemOfAnswer, signIn } from '@oxneer/api';
import type { SessionInfo } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';

import type { ProblemRoutes } from '@/lib/problem-routing';
import { createQueryClient } from '@/lib/query-client';

import { SignInForm } from '../_components/SignInForm';

// The calls themselves are tested in packages/api, against recorded answers and the backend.
jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getSession: jest.fn(),
  signIn: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const replace = jest.fn();
let address = '';
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(address),
}));

const readSession = jest.mocked(getSession);
const sendSignIn = jest.mocked(signIn);

function recordedProblem(file: string) {
  const answer = recordedAnswer(file);
  return problemOfAnswer(answer.status, answer.body);
}

/** A self-registered participant: the start page is the public one. */
const user = recordedAnswer('181-me-participant.json').body as SessionInfo;
const signInAnswer = recordedAnswer('001-login-superadmin.json').body as Awaited<
  ReturnType<typeof signIn>
>;
const notSignedIn = () => recordedProblem('189-me-not-signed-in.json');

let client: QueryClient;

function appRoutes(): ProblemRoutes {
  return {
    sessionEnded: jest.fn(),
    notSignedIn: jest.fn(),
    passwordChangeRequired: jest.fn(),
    accessDenied: jest.fn(),
    changedAtTheSameMoment: jest.fn(),
  };
}

beforeEach(() => {
  address = '';
  client = createQueryClient(appRoutes);
  window.sessionStorage.clear();
  // Nobody is signed in when the page opens.
  readSession.mockRejectedValue(notSignedIn());
});

afterEach(() => {
  client.clear();
  jest.clearAllMocks();
});

/** In strict mode, as the app runs in development: effects run twice. */
function renderForm() {
  render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <SignInForm />
      </QueryClientProvider>
    </StrictMode>,
  );
}

async function signInAs(username: string, password: string) {
  const person = userEvent.setup();
  await person.type(screen.getByLabelText('Username, email or mobile number'), username);
  await person.type(screen.getByLabelText('Password'), password);
  await person.click(screen.getByRole('button', { name: 'Sign in' }));
}

/** The sign-in works, and the session read after it names the user. */
function acceptSignIn(signedIn: SessionInfo = user) {
  sendSignIn.mockImplementation(() => {
    readSession.mockResolvedValue(signedIn);
    return Promise.resolve(signInAnswer);
  });
}

describe('SignInForm', () => {
  test('signs in and goes to the person’s start page', async () => {
    acceptSignIn();
    renderForm();

    await signInAs(' asha ', 'the password');

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(sendSignIn).toHaveBeenCalledWith(expect.anything(), {
      username: 'asha',
      password: 'the password',
    });
  });

  test('goes back to the page the person came from', async () => {
    address = 'callbackUrl=%2Fauctions%2Fa1';
    acceptSignIn();
    renderForm();

    await signInAs('asha', 'the password');

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/auctions/a1'));
  });

  test('does not follow a callbackUrl that leaves this site', async () => {
    address = 'callbackUrl=https%3A%2F%2Felsewhere.test%2Fadmin';
    acceptSignIn();
    renderForm();

    await signInAs('asha', 'the password');

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
  });

  test('sends a person with a mailed password to change it first', async () => {
    address = 'callbackUrl=%2Fadmin%2Fusers';
    acceptSignIn({ ...user, promptChangePassword: true });
    renderForm();

    await signInAs('asha', 'the mailed password');

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/change-password'));
  });

  test('shows the backend’s sentence for a wrong password, and stays', async () => {
    sendSignIn.mockRejectedValue(recordedProblem('187-login-probe-aucjduig.json'));
    renderForm();

    await signInAs('asha', 'wrong');

    expect(await screen.findByRole('alert')).toHaveTextContent('Bad credentials');
    expect(replace).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  test('says so when the browser kept no session', async () => {
    sendSignIn.mockResolvedValue(signInAnswer);
    renderForm();

    await signInAs('asha', 'the password');

    expect(await screen.findByRole('alert')).toHaveTextContent('did not keep the session');
    expect(replace).not.toHaveBeenCalled();
  });

  test('asks for both fields before it calls the backend', async () => {
    renderForm();

    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Enter your password')).toBeInTheDocument();
    expect(screen.getByText('Enter your username, email or mobile number')).toBeInTheDocument();
    expect(sendSignIn).not.toHaveBeenCalled();
  });

  test('shows once why the last session ended', async () => {
    window.sessionStorage.setItem(
      'oxneer.session-error',
      'Session expired: you signed in from another device',
    );

    renderForm();

    expect(
      await screen.findByText('Session expired: you signed in from another device'),
    ).toBeInTheDocument();
    expect(window.sessionStorage.getItem('oxneer.session-error')).toBeNull();
  });

  test('shows and hides the password', async () => {
    renderForm();
    const password = screen.getByLabelText('Password');

    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');

    await userEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  test('sends someone who is already signed in on their way', async () => {
    readSession.mockResolvedValue(user);

    renderForm();

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
  });
});
