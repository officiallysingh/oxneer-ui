import {
  ApiProblem,
  getSession,
  problemOfAnswer,
  sendVerificationCode,
  verifyEmailCode,
} from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { prepareJsdomForCodeEntry } from '@/components/auth/testing/code-entry-in-jsdom';
import type { ProblemRoutes } from '@/lib/problem-routing';
import { createQueryClient, takeSignInNotice } from '@/lib/query-client';

import { VerifyEmail } from '../_components/VerifyEmail';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getSession: jest.fn(),
  sendVerificationCode: jest.fn(),
  verifyEmailCode: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const replace = jest.fn();
let address = '';
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(address),
}));

const readSession = jest.mocked(getSession);
const sendCode = jest.mocked(sendVerificationCode);
const verify = jest.mocked(verifyEmailCode);

function refused(status: number, code: string, detail: string) {
  return new ApiProblem({ status, code, title: 'Refused', detail });
}

let client: QueryClient;
const routes: ProblemRoutes = {
  sessionEnded: jest.fn(),
  notSignedIn: jest.fn(),
  passwordChangeRequired: jest.fn(),
  accessDenied: jest.fn(),
  changedAtTheSameMoment: jest.fn(),
};

beforeAll(prepareJsdomForCodeEntry);

beforeEach(() => {
  address = '';
  client = createQueryClient(() => routes);
  window.sessionStorage.clear();
  // Nobody is signed in on this screen: an unverified email gets no session.
  const notSignedIn = recordedAnswer('189-me-not-signed-in.json');
  readSession.mockRejectedValue(problemOfAnswer(notSignedIn.status, notSignedIn.body));
  sendCode.mockResolvedValue(undefined);
  verify.mockResolvedValue({ registrationTicket: null });
});

afterEach(() => {
  client.clear();
  jest.clearAllMocks();
});

function renderScreen() {
  render(
    <QueryClientProvider client={client}>
      <VerifyEmail />
    </QueryClientProvider>,
  );
}

async function sendCodeTo(email?: string) {
  if (email !== undefined) await userEvent.type(screen.getByLabelText('Email'), email);
  await userEvent.click(screen.getByRole('button', { name: 'Send code' }));
}

async function enterCode(code: string) {
  await userEvent.type(await screen.findByLabelText('Code from the email'), code);
  await userEvent.click(screen.getByRole('button', { name: 'Verify email' }));
}

describe('verifying the email of an account, without a session', () => {
  test('the email the person signed in with is filled in, and a code is sent to it when asked', async () => {
    address = 'email=asha%40example.com';
    renderScreen();

    expect(screen.getByLabelText('Email')).toHaveValue('asha@example.com');
    // Nothing is sent before the person asks: opening the page again must not use up a code.
    expect(sendCode).not.toHaveBeenCalled();

    await sendCodeTo();

    expect(sendCode).toHaveBeenCalledWith(expect.anything(), 'asha@example.com');
    expect(await screen.findByRole('status')).toHaveTextContent(
      'A code is on its way to asha@example.com.',
    );
  });

  test('someone who signed in with a username is asked for the email', async () => {
    renderScreen();

    expect(screen.getByLabelText('Email')).toHaveValue('');
    await sendCodeTo('asha.rao');

    expect(await screen.findByText('Enter the email of your account')).toBeInTheDocument();
    expect(sendCode).not.toHaveBeenCalled();
  });

  test('the right code verifies the email and sends the person to sign in, which says so', async () => {
    address = 'email=asha%40example.com';
    renderScreen();

    await sendCodeTo();
    await enterCode('482913');

    expect(verify).toHaveBeenCalledWith(expect.anything(), {
      email: 'asha@example.com',
      code: '482913',
    });
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/sign-in'));
    expect(takeSignInNotice()).toBe('Email verified. Sign in to continue.');
  });

  test('the page the person was heading for is kept for the sign-in', async () => {
    address = 'email=asha%40example.com&callbackUrl=%2Fauction%2Fa1';
    renderScreen();

    await sendCodeTo();
    await enterCode('482913');

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith('/sign-in?callbackUrl=%2Fauction%2Fa1'),
    );
  });

  test.each([
    [
      'a wrong code',
      refused(401, 'invalid-verification-code', 'Invalid verification code'),
      'That code is not right. Check the email and try again.',
    ],
    [
      'an expired code',
      refused(401, 'verification-code-expired', 'Verification code has expired'),
      'This code has expired. Send a new one.',
    ],
    [
      'too many wrong codes',
      refused(
        429,
        'verification-code-too-many-attempts',
        'Too many unsuccessful attempts. Please retry after 1 Hour',
      ),
      'Too many unsuccessful attempts. Please retry after 1 Hour',
    ],
  ])('%s is told here, and nobody is sent to sign in', async (_case, problem, sentence) => {
    address = 'email=asha%40example.com';
    verify.mockRejectedValue(problem);
    renderScreen();

    await sendCodeTo();
    await enterCode('000000');

    expect(await screen.findByRole('alert')).toHaveTextContent(sentence);
    expect(replace).not.toHaveBeenCalled();
    // A 401 for a code is not a lost session.
    expect(routes.sessionEnded).not.toHaveBeenCalled();
    expect(routes.notSignedIn).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Code from the email')).toHaveValue('');
  });

  test('a code asked for too soon: the platform’s sentence, and the code the person has can be typed', async () => {
    address = 'email=asha%40example.com';
    const tooSoon =
      'A verification code was sent recently. You can request a new one after 1 Minute';
    sendCode.mockRejectedValue(refused(429, 'verification-code-regeneration-too-early', tooSoon));
    renderScreen();

    await sendCodeTo();

    expect(await screen.findByRole('alert')).toHaveTextContent(tooSoon);
    expect(screen.getByLabelText('Code from the email')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Send again in \d+ s/ })).toBeDisabled();
  });

  test('an email no account uses is told, with the way to sign up', async () => {
    address = 'email=new.person%40example.com';
    verify.mockResolvedValue({ registrationTicket: 'a-ticket' });
    renderScreen();

    await sendCodeTo();
    await enterCode('482913');

    expect(await screen.findByRole('status')).toHaveTextContent(
      'new.person@example.com is verified, but no account uses it.',
    );
    expect(screen.getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '/signup');
    expect(replace).not.toHaveBeenCalled();
  });

  test('the person can go back and name another email', async () => {
    address = 'email=asha%40example.com';
    renderScreen();

    await sendCodeTo();
    await userEvent.click(await screen.findByRole('button', { name: 'Use another email' }));

    expect(screen.getByLabelText('Email')).toHaveValue('asha@example.com');
    expect(screen.queryByLabelText('Code from the email')).not.toBeInTheDocument();
    // The button that was pressed is gone with its step: the cursor is in the field.
    await waitFor(() => expect(screen.getByLabelText('Email')).toHaveFocus());
  });

  test('there is no step for a mobile number', async () => {
    address = 'email=asha%40example.com';
    renderScreen();

    await sendCodeTo();
    await enterCode('482913');

    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(screen.queryByText(/mobile/i)).not.toBeInTheDocument();
  });
});
