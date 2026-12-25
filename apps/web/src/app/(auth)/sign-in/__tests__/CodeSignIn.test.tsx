import { ApiProblem, getSession, sendSignInCode, signInWithCode } from '@oxneer/api';
import type { SessionInfo } from '@oxneer/api';
import { problemOfAnswer } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { prepareJsdomForCodeEntry } from '@/components/auth/testing/code-entry-in-jsdom';
import type { ProblemRoutes } from '@/lib/problem-routing';
import { createQueryClient } from '@/lib/query-client';

import { SignInForm } from '../_components/SignInForm';

// The calls themselves are tested in packages/api, against recorded answers.
jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getSession: jest.fn(),
  sendSignInCode: jest.fn(),
  signInWithCode: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const replace = jest.fn();
const push = jest.fn();
let address = '';
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace, push }),
  useSearchParams: () => new URLSearchParams(address),
}));

const readSession = jest.mocked(getSession);
const sendCode = jest.mocked(sendSignInCode);
const signIn = jest.mocked(signInWithCode);

const participant = recordedAnswer('181-me-participant.json').body as SessionInfo;
const notSignedIn = () => {
  const answer = recordedAnswer('189-me-not-signed-in.json');
  return problemOfAnswer(answer.status, answer.body);
};

function refused(status: number, code: string, detail: string) {
  return new ApiProblem({ status, code, title: 'Refused', detail });
}
const TOO_SOON = 'An OTP was sent recently. You can request a new one after 1 Minute';
const TOO_MANY = 'Too many unsuccessful attempts. Please retry after 1 Hour';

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

beforeAll(prepareJsdomForCodeEntry);

beforeEach(() => {
  address = '';
  client = createQueryClient(appRoutes);
  window.sessionStorage.clear();
  readSession.mockRejectedValue(notSignedIn());
  sendCode.mockResolvedValue(undefined);
});

afterEach(() => {
  client.clear();
  jest.clearAllMocks();
  jest.useRealTimers();
});

function renderForm() {
  render(
    <QueryClientProvider client={client}>
      <SignInForm />
    </QueryClientProvider>,
  );
}

const person = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

/** Chooses the one-time code and asks for one. */
async function askForCode(loginName: string) {
  await person().click(screen.getByRole('button', { name: 'Sign in with a one-time code' }));
  await person().type(screen.getByLabelText('Username or email'), loginName);
  await person().click(screen.getByRole('button', { name: 'Send code' }));
}

async function enterCode(code: string) {
  await person().type(await screen.findByLabelText('Code from the email'), code);
  await person().click(screen.getByRole('button', { name: 'Sign in' }));
}

/** The code is right, and the session read after it names the user. */
function acceptCode(signedIn: SessionInfo = participant) {
  signIn.mockImplementation(() => {
    readSession.mockResolvedValue(signedIn);
    return Promise.resolve({
      authenticationMode: 'OTP_LOGIN',
      authenticated: true,
      username: signedIn.username,
      promptChangePassword: signedIn.promptChangePassword,
    });
  });
}

describe('signing in with a one-time code', () => {
  test('a code is asked for the login name, and the page says where it went without saying whether an account exists', async () => {
    renderForm();

    await askForCode('  asha.rao ');

    expect(sendCode).toHaveBeenCalledWith(expect.anything(), 'asha.rao');
    expect(await screen.findByRole('status')).toHaveTextContent(
      'If asha.rao has an account, a code is on its way to its email.',
    );
    expect(screen.getByLabelText('Code from the email')).toBeInTheDocument();
  });

  test('a mobile number is told that codes go to an email only, and nothing is asked of the backend', async () => {
    renderForm();

    await askForCode('9876543210');

    expect(
      await screen.findByText('Codes are sent by email only. Enter your username or email.'),
    ).toBeInTheDocument();
    expect(sendCode).not.toHaveBeenCalled();
  });

  test('the six digits sign the person in, who goes to their start page', async () => {
    acceptCode();
    renderForm();

    await askForCode('asha.rao');
    await enterCode('482913');

    expect(signIn).toHaveBeenCalledWith(expect.anything(), {
      username: 'asha.rao',
      code: '482913',
    });
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
  });

  test('the page the person came from is where they land', async () => {
    address = 'callbackUrl=%2Fauction%2Fa1';
    acceptCode();
    renderForm();

    await askForCode('asha.rao');
    await enterCode('482913');

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/auction/a1'));
  });

  test('someone with a mailed password is not sent to change it: a code did not use the password', async () => {
    acceptCode({ ...participant, promptChangePassword: true });
    renderForm();

    await askForCode('asha.rao');
    await enterCode('482913');

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(replace).not.toHaveBeenCalledWith('/change-password');
  });

  test('the button waits for all six digits', async () => {
    renderForm();

    await askForCode('asha.rao');
    await person().type(await screen.findByLabelText('Code from the email'), '48291');

    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled();
  });

  test.each([
    [
      'a wrong code',
      refused(401, 'invalid-otp', 'Invalid OTP'),
      'That code is not right. Check the email and try again.',
    ],
    [
      'an expired code',
      refused(401, 'otp-expired', 'OTP has expired. Please generate a new one'),
      'This code has expired. Send a new one.',
    ],
    ['too many wrong codes', refused(429, 'otp-too-many-attempts', TOO_MANY), TOO_MANY],
    [
      'a disabled account',
      refused(401, 'disabled-exception', 'User is disabled'),
      'This account is disabled. Contact your administrator.',
    ],
  ])('%s is told, and the code can be typed again', async (_case, problem, sentence) => {
    signIn.mockRejectedValue(problem);
    renderForm();

    await askForCode('asha.rao');
    await enterCode('000000');

    expect(await screen.findByRole('alert')).toHaveTextContent(sentence);
    expect(replace).not.toHaveBeenCalled();
    // The refused digits are gone and the cursor is back in the field: the next six can be typed at once.
    const entry = screen.getByLabelText('Code from the email');
    expect(entry).toHaveValue('');
    expect(entry).toHaveFocus();

    acceptCode();
    await enterCode('482913');
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
  });

  test('a right code for an unverified email leads to the verification screen', async () => {
    signIn.mockRejectedValue(
      refused(401, 'email-id-not-verified-exception', 'Your email address is not verified.'),
    );
    renderForm();

    await askForCode('asha@example.com');
    await enterCode('482913');

    await waitFor(() => expect(push).toHaveBeenCalledWith('/verify?email=asha%40example.com'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('another code can be asked for after a minute, which is counted down', async () => {
    jest.useFakeTimers();
    renderForm();

    await askForCode('asha.rao');

    const again = await screen.findByRole('button', { name: 'Send again in 60 s' });
    expect(again).toBeDisabled();

    act(() => jest.advanceTimersByTime(18_000));
    expect(screen.getByRole('button', { name: 'Send again in 42 s' })).toBeDisabled();

    act(() => jest.advanceTimersByTime(42_000));
    await person().click(screen.getByRole('button', { name: 'Send again' }));

    expect(sendCode).toHaveBeenCalledTimes(2);
    expect(await screen.findByRole('button', { name: 'Send again in 60 s' })).toBeDisabled();
  });

  test('a code asked for too soon keeps the person at the code they have, with the platform’s sentence and the wait', async () => {
    sendCode.mockRejectedValue(refused(429, 'otp-regeneration-too-early', TOO_SOON));
    renderForm();

    await askForCode('asha.rao');

    expect(await screen.findByRole('alert')).toHaveTextContent(TOO_SOON);
    expect(screen.getByLabelText('Code from the email')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Send again in \d+ s/ })).toBeDisabled();
  });

  test('five codes within the hour: the platform’s sentence, and no code to type', async () => {
    const limit = 'You have exhausted the OTP generation limit. Please retry after 1 Hour';
    sendCode.mockRejectedValue(refused(429, 'otp-generation-limit-exhausted', limit));
    renderForm();

    await askForCode('asha.rao');

    expect(await screen.findByRole('alert')).toHaveTextContent(limit);
    expect(screen.queryByLabelText('Code from the email')).not.toBeInTheDocument();
  });

  test('the person can go back to another login name, and to the password', async () => {
    renderForm();

    await askForCode('asha.rao');
    await person().click(
      await screen.findByRole('button', { name: 'Use another username or email' }),
    );
    expect(screen.getByLabelText('Username or email')).toHaveValue('');
    // The button that was pressed is gone with its step: the cursor is in the field.
    await waitFor(() => expect(screen.getByLabelText('Username or email')).toHaveFocus());

    await person().click(screen.getByRole('button', { name: 'Sign in with a password' }));
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
  });

  test('a refusal stays with the way of signing in it was given for', async () => {
    const limit = 'Too many requests. Please retry after 3540 seconds';
    sendCode.mockRejectedValue(refused(429, 'too-many-requests', limit));
    renderForm();

    await askForCode('asha.rao');
    expect(await screen.findByRole('alert')).toHaveTextContent(limit);

    await person().click(screen.getByRole('button', { name: 'Sign in with a password' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await person().click(screen.getByRole('button', { name: 'Sign in with a one-time code' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
