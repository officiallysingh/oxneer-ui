import {
  askForEmailChange,
  confirmEmailChange,
  getSession,
  problemOfAnswer,
  sendVerificationCode,
  withdrawEmailChange,
  type SessionInfo,
} from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { toast, TooltipProvider } from '@oxneer/ui';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { prepareJsdomForCodeEntry } from '@/components/auth/testing/code-entry-in-jsdom';
import { useSession } from '@/hooks/useSession';
import { createQueryClient, takeSignInNotice } from '@/lib/query-client';
import { signInUrl } from '@/lib/routes';

import { EmailSection } from '../_components/EmailSection';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  askForEmailChange: jest.fn(),
  confirmEmailChange: jest.fn(),
  getSession: jest.fn(),
  sendVerificationCode: jest.fn(),
  withdrawEmailChange: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const replace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

const readSession = jest.mocked(getSession);
const ask = jest.mocked(askForEmailChange);
const withdraw = jest.mocked(withdrawEmailChange);
const confirm = jest.mocked(confirmEmailChange);
const sendCode = jest.mocked(sendVerificationCode);

const CURRENT = 'asha.rao@example.com';
const NEW = 'asha.new@example.com';
const ASHA: SessionInfo = {
  ...(recordedAnswer('181-me-participant.json').body as SessionInfo),
  emailId: CURRENT,
  pendingEmailId: null,
};
const ASHA_WAITING: SessionInfo = { ...ASHA, pendingEmailId: NEW };

function refused(status: number, code: string, detail: string, violations: unknown[] = []) {
  return problemOfAnswer(status, { status, code, title: 'Refused', detail, violations });
}

/** The section as the profile shows it: for the person the session holds now. */
function SectionOfTheSession() {
  const { user } = useSession();
  return user ? <EmailSection user={user} /> : <p>Nobody is signed in</p>;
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
  readSession.mockResolvedValue(ASHA);
  ask.mockResolvedValue(undefined);
  withdraw.mockResolvedValue(undefined);
  sendCode.mockResolvedValue(undefined as never);
  confirm.mockResolvedValue('Email changed successfully. Sign in again with your new email');
  jest.spyOn(toast, 'success').mockImplementation(() => '');
  jest.spyOn(toast, 'error').mockImplementation(() => '');
});

afterEach(() => {
  client.clear();
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

function renderSection() {
  render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <SectionOfTheSession />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

async function nameNewAddress(address: string) {
  await userEvent.click(await screen.findByRole('button', { name: 'Change email' }));
  if (address) await userEvent.type(screen.getByRole('textbox', { name: /^New email/ }), address);
  await userEvent.click(screen.getByRole('button', { name: 'Save and send code' }));
}

async function enterCode(code: string) {
  await userEvent.type(await screen.findByLabelText('Code from the email'), code);
  await userEvent.click(screen.getByRole('button', { name: 'Verify new email' }));
}

describe('the email of the account', () => {
  test('with no change waiting: the email, and the way to change it', async () => {
    renderSection();

    expect(await screen.findByRole('textbox', { name: 'Email' })).toHaveValue(CURRENT);
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveAttribute('readonly');
    expect(screen.getByRole('button', { name: 'Change email' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Code from the email')).not.toBeInTheDocument();
  });

  test('a new address is saved, waits, and its code is asked for; the email stays', async () => {
    renderSection();
    await screen.findByRole('button', { name: 'Change email' });
    readSession.mockResolvedValue(ASHA_WAITING);

    await nameNewAddress(NEW);

    expect(await screen.findByText(NEW)).toBeInTheDocument();
    expect(screen.getByText(/is waiting for verification/)).toBeInTheDocument();
    expect(ask).toHaveBeenCalledWith(expect.anything(), NEW);
    // Saving the address mails nothing: the screen asks for the code.
    await waitFor(() => expect(sendCode).toHaveBeenCalledWith(expect.anything(), NEW));
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveValue(CURRENT);
    expect(await screen.findByLabelText('Code from the email')).toBeInTheDocument();
  });

  test.each([
    ['', 'Enter the new email'],
    ['asha.new', 'Enter a valid email address'],
    [CURRENT, 'This is your email already'],
  ])('the address "%s" is told "%s" and not sent', async (address, message) => {
    renderSection();

    await nameNewAddress(address);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(ask).not.toHaveBeenCalled();
  });

  test('an address the platform refuses is told at the field', async () => {
    ask.mockRejectedValue(
      refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
        {
          code: '400',
          message: 'must be a well-formed email address',
          details: 'Invalid value for property emailId',
        },
      ]),
    );
    renderSection();

    await nameNewAddress('asha@new.example');

    expect(await screen.findByText('must be a well-formed email address')).toBeInTheDocument();
    expect(sendCode).not.toHaveBeenCalled();
  });

  test('"Cancel" leaves the address as it is', async () => {
    renderSection();
    await userEvent.click(await screen.findByRole('button', { name: 'Change email' }));
    // The cursor follows the step: into the form's field, and back to where the change starts.
    await waitFor(() => expect(screen.getByRole('textbox', { name: /^New email/ })).toHaveFocus());

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Change email' })).toHaveFocus());
    expect(ask).not.toHaveBeenCalled();
  });
});

describe('a new email that waits for its code', () => {
  beforeEach(() => readSession.mockResolvedValue(ASHA_WAITING));

  test('is shown under the account’s email; no code is sent by opening the page', async () => {
    renderSection();

    expect(await screen.findByText(NEW)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveValue(CURRENT);
    expect(screen.getByLabelText('Code from the email')).toBeInTheDocument();
    expect(sendCode).not.toHaveBeenCalled();
  });

  test('"Send again" mails a code to the waiting address', async () => {
    renderSection();

    await userEvent.click(await screen.findByRole('button', { name: 'Send again' }));

    await waitFor(() => expect(sendCode).toHaveBeenCalledWith(expect.anything(), NEW));
    expect(await screen.findByRole('button', { name: /Send again in \d+ s/ })).toBeDisabled();
  });

  test('a code asked for too soon is said in the platform’s sentence', async () => {
    sendCode.mockRejectedValue(
      refused(
        429,
        'verification-code-regeneration-too-early',
        'A verification code was sent recently. You can request a new one after 1 Minute',
      ),
    );
    renderSection();

    await userEvent.click(await screen.findByRole('button', { name: 'Send again' }));

    expect(
      await screen.findByText(
        'A verification code was sent recently. You can request a new one after 1 Minute',
      ),
    ).toBeInTheDocument();
  });

  test('the right code ends the session: the sign-in page says so, and leads back here', async () => {
    renderSection();

    await enterCode('482913');

    await waitFor(() => expect(replace).toHaveBeenCalledWith(signInUrl('/profile')));
    expect(confirm).toHaveBeenCalledWith(expect.anything(), '482913');
    expect(takeSignInNotice()).toBe(
      'Email changed successfully. Sign in again with your new email',
    );
  });

  test('a wrong code is told, and the person stays signed in', async () => {
    confirm.mockRejectedValue(
      refused(401, 'invalid-verification-code', 'Invalid verification code'),
    );
    renderSection();

    await enterCode('000000');

    expect(
      await screen.findByText('That code is not right. Check the email and try again.'),
    ).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
    expect(takeSignInNotice()).toBeNull();
    expect(screen.getByLabelText('Code from the email')).toHaveValue('');
  });

  test('an address another account took meanwhile is said in the platform’s sentence', async () => {
    const taken = 'Another account has taken this email address since you asked for the change';
    confirm.mockRejectedValue(refused(409, 'email-change-address-taken', taken));
    renderSection();

    await enterCode('482913');

    expect(await screen.findByText(taken)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Use another address' })).toBeEnabled();
    expect(replace).not.toHaveBeenCalled();
  });

  test('a change that waits no longer: the account is shown as it is', async () => {
    const gone = 'No new email address of yours is waiting to be verified. Change your email first';
    confirm.mockRejectedValue(refused(409, 'email-change-not-pending', gone));
    renderSection();
    await screen.findByLabelText('Code from the email');
    readSession.mockResolvedValue(ASHA);

    await enterCode('482913');

    expect(await screen.findByRole('button', { name: 'Change email' })).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith(gone);
  });

  test('"Cancel change" withdraws it with the account’s own email', async () => {
    renderSection();
    await screen.findByLabelText('Code from the email');
    readSession.mockResolvedValue(ASHA);

    await userEvent.click(screen.getByRole('button', { name: 'Cancel change' }));

    expect(await screen.findByRole('button', { name: 'Change email' })).toBeInTheDocument();
    expect(withdraw).toHaveBeenCalledWith(expect.anything(), CURRENT);
    expect(toast.success).toHaveBeenCalledWith('Email change cancelled');
  });

  test('"Use another address" starts from the waiting one and replaces it', async () => {
    const other = 'asha.other@example.com';
    renderSection();
    await userEvent.click(await screen.findByRole('button', { name: 'Use another address' }));
    const field = screen.getByRole('textbox', { name: /^New email/ });
    expect(field).toHaveValue(NEW);
    readSession.mockResolvedValue({ ...ASHA, pendingEmailId: other });

    await userEvent.clear(field);
    await userEvent.type(field, other);
    await userEvent.click(screen.getByRole('button', { name: 'Save and send code' }));

    expect(await screen.findByText(other)).toBeInTheDocument();
    expect(ask).toHaveBeenCalledWith(expect.anything(), other);
    await waitFor(() => expect(sendCode).toHaveBeenCalledWith(expect.anything(), other));
  });
});
