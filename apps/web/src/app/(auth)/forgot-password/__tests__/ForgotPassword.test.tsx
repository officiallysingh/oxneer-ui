import {
  getSession,
  problemOfAnswer,
  recoverPassword,
  sendPasswordRecoveryCode,
} from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { TooltipProvider } from '@oxneer/ui';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { prepareJsdomForCodeEntry } from '@/components/auth/testing/code-entry-in-jsdom';
import type { ProblemRoutes } from '@/lib/problem-routing';
import { createQueryClient, takeSignInNotice } from '@/lib/query-client';

import { ForgotPassword } from '../_components/ForgotPassword';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getSession: jest.fn(),
  recoverPassword: jest.fn(),
  sendPasswordRecoveryCode: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const replace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

const sendCode = jest.mocked(sendPasswordRecoveryCode);
const recover = jest.mocked(recoverPassword);

const PLATFORM_ANSWER =
  'If this username or email has an account, a code to set a new password was sent to its email';
const CHANGED = 'Password changed successfully. Sign in with your new password';
const NEW_PASSWORD = 'Example1';
const NOT_SIGNED_IN = recordedAnswer('189-me-not-signed-in.json');

function refused(status: number, code: string, detail: string, violations: unknown[] = []) {
  return problemOfAnswer(status, { status, code, title: 'Refused', detail, violations });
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
  client = createQueryClient(() => routes);
  window.sessionStorage.clear();
  jest
    .mocked(getSession)
    .mockRejectedValue(problemOfAnswer(NOT_SIGNED_IN.status, NOT_SIGNED_IN.body));
  sendCode.mockResolvedValue(PLATFORM_ANSWER);
  recover.mockResolvedValue(CHANGED);
});

afterEach(() => {
  client.clear();
  jest.clearAllMocks();
});

function renderScreen() {
  render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <ForgotPassword />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

async function askForCode(loginName: string) {
  if (loginName) await userEvent.type(screen.getByLabelText('Email or username'), loginName);
  await userEvent.click(screen.getByRole('button', { name: 'Send code' }));
}

async function setNewPassword(code: string, password: string) {
  await userEvent.type(await screen.findByLabelText('Code from the email'), code);
  if (password) await userEvent.type(screen.getByLabelText(/^New password/), password);
  await userEvent.click(screen.getByRole('button', { name: 'Set new password' }));
}

describe('a forgotten password', () => {
  test.each([
    ['an email', 'asha.rao@example.com'],
    ['a username', 'asha.rao'],
    ['a name nobody has', 'nobody.here'],
    // No code goes to a mobile number, and the screen behaves no differently for one.
    ['a mobile number', '9876543210'],
  ])('%s gets the platform’s one answer and the next step', async (_case, loginName) => {
    renderScreen();

    await askForCode(loginName);

    expect(sendCode).toHaveBeenCalledWith(expect.anything(), loginName);
    expect(await screen.findByRole('status')).toHaveTextContent(PLATFORM_ANSWER);
    expect(screen.getByLabelText('Code from the email')).toBeInTheDocument();
    expect(screen.getByLabelText(/^New password/)).toBeInTheDocument();
  });

  test('the field says where the code goes', () => {
    renderScreen();

    expect(screen.getByText(/The code goes to the email of the account/)).toBeInTheDocument();
  });

  test('nothing typed: the field says so and nothing is asked', async () => {
    renderScreen();

    await askForCode('');

    expect(await screen.findByText('Enter your email or username')).toBeInTheDocument();
    expect(sendCode).not.toHaveBeenCalled();
  });

  test('the code and the new password set it, and the sign-in page says so', async () => {
    renderScreen();
    await askForCode('asha.rao');

    await setNewPassword('482913', NEW_PASSWORD);

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/sign-in'));
    expect(recover).toHaveBeenCalledWith(expect.anything(), {
      loginName: 'asha.rao',
      code: '482913',
      newPassword: NEW_PASSWORD,
    });
    expect(takeSignInNotice()).toBe(CHANGED);
  });

  test('a refused code: the platform’s sentence, on this screen, and the new password stays typed', async () => {
    const sentence = 'This code is not correct or has expired. Ask for a new code and try again';
    recover.mockRejectedValue(refused(400, 'password-recovery-code-invalid', sentence));
    renderScreen();
    await askForCode('asha.rao');

    await setNewPassword('000000', NEW_PASSWORD);

    expect(await screen.findByRole('alert')).toHaveTextContent(sentence);
    expect(replace).not.toHaveBeenCalled();
    expect(routes.sessionEnded).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Code from the email')).toHaveValue('');
    expect(screen.getByLabelText(/^New password/)).toHaveValue(NEW_PASSWORD);
    expect(screen.getByRole('button', { name: /Send again/ })).toBeInTheDocument();
  });

  test('a new password that breaks the rule is told at its field, costs no attempt and keeps the code', async () => {
    renderScreen();
    await askForCode('asha.rao');

    await setNewPassword('482913', 'short');

    expect(await screen.findByText(/^Password must be/)).toBeInTheDocument();
    expect(recover).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Code from the email')).toHaveValue('482913');
  });

  test('no new password: asked for at its field', async () => {
    renderScreen();
    await askForCode('asha.rao');

    await setNewPassword('482913', '');

    expect(await screen.findByText('Choose a new password')).toBeInTheDocument();
    expect(recover).not.toHaveBeenCalled();
  });

  test('a password the platform refuses is told at its field in the platform’s words, and the code is kept', async () => {
    const rule = 'The new password needs 6 to 12 characters with an upper-case letter';
    recover.mockRejectedValue(
      refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
        { code: '400', message: rule, details: 'Invalid value for property newPassword' },
      ]),
    );
    renderScreen();
    await askForCode('asha.rao');

    await setNewPassword('482913', NEW_PASSWORD);

    expect(await screen.findByText(rule)).toBeInTheDocument();
    expect(screen.queryByText('Request validation failed')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Code from the email')).toHaveValue('482913');
  });

  test('five wrong codes: the platform’s sentence with the wait', async () => {
    const blocked = 'Too many unsuccessful attempts. Please retry after 1 Hour';
    recover.mockRejectedValue(refused(429, 'otp-too-many-attempts', blocked));
    renderScreen();
    await askForCode('asha.rao');

    await setNewPassword('000000', NEW_PASSWORD);

    expect(await screen.findByRole('alert')).toHaveTextContent(blocked);
  });

  test('"Send again" waits a minute after a code was sent', async () => {
    renderScreen();

    await askForCode('asha.rao');

    expect(await screen.findByRole('button', { name: /Send again in \d+ s/ })).toBeDisabled();
  });

  test('a code asked for too soon: the platform’s sentence, and the code the person has can be typed', async () => {
    const tooSoon = 'An OTP was sent recently. You can request a new one after 1 Minute';
    sendCode.mockRejectedValue(refused(429, 'otp-regeneration-too-early', tooSoon));
    renderScreen();

    await askForCode('asha.rao');

    expect(await screen.findByRole('alert')).toHaveTextContent(tooSoon);
    expect(screen.getByLabelText('Code from the email')).toBeInTheDocument();
  });

  test('the person can go back and give another email or username', async () => {
    renderScreen();
    await askForCode('asha.rao');

    await userEvent.click(
      await screen.findByRole('button', { name: 'Use another email or username' }),
    );

    expect(screen.getByLabelText('Email or username')).toHaveValue('asha.rao');
    expect(screen.queryByLabelText('Code from the email')).not.toBeInTheDocument();
    // The button that was pressed is gone with its step: the cursor is in the field.
    await waitFor(() => expect(screen.getByLabelText('Email or username')).toHaveFocus());
  });
});
