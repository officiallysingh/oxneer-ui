import {
  changeOwnPassword,
  getSession,
  problemOfAnswer,
  signOut,
  type SessionInfo,
} from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { TooltipProvider } from '@oxneer/ui';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { createQueryClient, takeSignInNotice } from '@/lib/query-client';

import { ChangePassword } from '../_components/ChangePassword';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  changeOwnPassword: jest.fn(),
  getSession: jest.fn(),
  signOut: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const replace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

const readSession = jest.mocked(getSession);
const change = jest.mocked(changeOwnPassword);

const NOT_SIGNED_IN = recordedAnswer('189-me-not-signed-in.json');
const PARTICIPANT = recordedAnswer('181-me-participant.json').body as SessionInfo;
/** Signed in with a password that was sent by email: held until it is changed. */
const HELD: SessionInfo = { ...PARTICIPANT, promptChangePassword: true };
const MAILED = 'Mailed1x';
const CHOSEN = 'Example1';

function refused(status: number, code: string, detail: string, violations: unknown[] = []) {
  return problemOfAnswer(status, { status, code, title: 'Refused', detail, violations });
}

let client: QueryClient;

beforeEach(() => {
  client = createQueryClient(() => ({
    sessionEnded: jest.fn(),
    notSignedIn: jest.fn(),
    passwordChangeRequired: jest.fn(),
    accessDenied: jest.fn(),
    changedAtTheSameMoment: jest.fn(),
  }));
  window.sessionStorage.clear();
  readSession.mockResolvedValue(HELD);
  change.mockResolvedValue(undefined);
  jest.mocked(signOut).mockResolvedValue(undefined);
});

afterEach(() => {
  client.clear();
  jest.clearAllMocks();
});

function renderScreen() {
  render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <ChangePassword />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

async function choose(mailed: string, chosen: string) {
  // The form is there once the session is read.
  const mailedField = await screen.findByLabelText(/^Password from the email/);
  if (mailed) await userEvent.type(mailedField, mailed);
  if (chosen) await userEvent.type(screen.getByLabelText(/^New password/), chosen);
  await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
}

describe('choosing one’s own password after a mailed one', () => {
  test('the change is sent as the old and the new password; then the person signs in again', async () => {
    renderScreen();

    await choose(MAILED, CHOSEN);

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/sign-in'));
    expect(change).toHaveBeenCalledWith(expect.anything(), {
      oldPassword: MAILED,
      newPassword: CHOSEN,
    });
    // The change ended the session: the sign-in page says why the person is there.
    expect(takeSignInNotice()).toBe('Password changed. Sign in with your new password.');
  });

  test('a wrong current password is told at its field, and the person stays', async () => {
    change.mockRejectedValue(
      refused(400, 'password-change-old-password-wrong', 'The current password is not correct'),
    );
    renderScreen();

    await choose('Wrong1xx', CHOSEN);

    expect(await screen.findByText('The current password is wrong')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password from the email/)).toHaveFocus();
    expect(replace).not.toHaveBeenCalled();
  });

  test('a new password that breaks the rule is told at its field and not sent', async () => {
    renderScreen();

    await choose(MAILED, 'short');

    expect(await screen.findByText(/^Password must be/)).toBeInTheDocument();
    expect(change).not.toHaveBeenCalled();
  });

  test('the mailed password again is no new password (the platform would take it)', async () => {
    renderScreen();

    await choose(MAILED, MAILED);

    expect(
      await screen.findByText('Choose a password other than the current one'),
    ).toBeInTheDocument();
    expect(change).not.toHaveBeenCalled();
  });

  test('both fields are asked for', async () => {
    renderScreen();

    await choose('', '');

    expect(await screen.findByText('Enter the password from the email')).toBeInTheDocument();
    expect(screen.getByText('Choose a new password')).toBeInTheDocument();
    expect(change).not.toHaveBeenCalled();
  });

  test('a value the platform refuses is shown at its field', async () => {
    change.mockRejectedValue(
      refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
        {
          code: '400',
          message: 'must not be one of your last passwords',
          details: 'Invalid value for property newPassword',
        },
      ]),
    );
    renderScreen();

    await choose(MAILED, CHOSEN);

    expect(await screen.findByText('must not be one of your last passwords')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  test('"Log out" is the only other way off the screen', async () => {
    renderScreen();

    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }));

    await waitFor(() => expect(signOut).toHaveBeenCalled());
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/sign-in'));
  });

  test('nobody signed in: on to the sign-in page', async () => {
    readSession.mockRejectedValue(problemOfAnswer(NOT_SIGNED_IN.status, NOT_SIGNED_IN.body));
    renderScreen();

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/sign-in'));
    expect(screen.queryByLabelText(/^New password/)).not.toBeInTheDocument();
  });

  test('a person whose password was not mailed has nothing to do here', async () => {
    readSession.mockResolvedValue(PARTICIPANT);
    renderScreen();

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(screen.queryByLabelText(/^New password/)).not.toBeInTheDocument();
  });
});
