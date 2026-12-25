import {
  availabilityOf,
  getSession,
  problemOfAnswer,
  registerAccount,
  signIn,
  type SessionInfo,
} from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { TooltipProvider } from '@oxneer/ui';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { createQueryClient } from '@/lib/query-client';

import { GoogleReturn } from '../_components/GoogleReturn';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  availabilityOf: jest.fn(),
  getSession: jest.fn(),
  registerAccount: jest.fn(),
  signIn: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {}, API_URL: 'http://backend.test' }));

const replace = jest.fn();
let address = '';
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(address),
}));

const readSession = jest.mocked(getSession);
const register = jest.mocked(registerAccount);
const signInWithPassword = jest.mocked(signIn);

const NOT_SIGNED_IN = recordedAnswer('189-me-not-signed-in.json');
const PARTICIPANT = recordedAnswer('181-me-participant.json').body as SessionInfo;
const NEW_PERSON =
  'authenticationMode=OIDC_LOGIN&authenticated=false&newUser=true&emailId=asha.rao%40example.com' +
  '&firstName=Asha&lastName=Rao&picture=&registrationTicket=googles-ticket';
const PICTURE_URL = 'https://lh3.googleusercontent.com/a/picture';
const PICTURE = 'data:image/png;base64,iVBORw0KGgo=';

let client: QueryClient;
const fetchPicture = jest.fn();

beforeEach(() => {
  address = '';
  client = createQueryClient(() => ({
    sessionEnded: jest.fn(),
    notSignedIn: jest.fn(),
    passwordChangeRequired: jest.fn(),
    accessDenied: jest.fn(),
    changedAtTheSameMoment: jest.fn(),
  }));
  window.sessionStorage.clear();
  readSession.mockRejectedValue(problemOfAnswer(NOT_SIGNED_IN.status, NOT_SIGNED_IN.body));
  jest.mocked(availabilityOf).mockResolvedValue('free');
  register.mockResolvedValue({ id: 'u1', etag: '"0"' });
  signInWithPassword.mockImplementation(async () => {
    readSession.mockResolvedValue(PARTICIPANT);
    return {
      authenticationMode: 'FORM_LOGIN',
      authenticated: true,
      username: 'asha.rao',
      promptChangePassword: false,
    };
  });
  fetchPicture.mockResolvedValue({ ok: true, json: async () => ({ dataUrl: PICTURE }) });
  global.fetch = fetchPicture;
});

afterEach(() => {
  client.clear();
  jest.clearAllMocks();
});

function renderReturn(query: string) {
  address = query;
  render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <GoogleReturn />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

async function chooseUsernameAndPassword() {
  await userEvent.type(screen.getByRole('textbox', { name: /^Username/ }), 'asha.rao');
  await userEvent.type(screen.getByLabelText(/^Password/), 'Example1');
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
}

describe('coming back from Google', () => {
  test('with an account: the session is read and the person goes on', async () => {
    readSession.mockResolvedValue(PARTICIPANT);
    renderReturn(
      'authenticationMode=OIDC_LOGIN&authenticated=true&username=asha.rao&promptChangePassword=false',
    );

    expect(screen.getByRole('status')).toHaveTextContent('Signing you in…');
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
  });

  test('a mailed password is not asked to be changed after Google: that session is not held', async () => {
    readSession.mockResolvedValue({ ...PARTICIPANT, promptChangePassword: true });
    renderReturn('authenticated=true&username=asha.rao&promptChangePassword=true');

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
  });

  test('"signed in", but no session came with it: said, with the way back to sign in', async () => {
    renderReturn('authenticated=true&username=asha.rao');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sign-in with Google did not complete. Try again.',
    );
    expect(screen.getByRole('link', { name: 'Back to sign in' })).toHaveAttribute(
      'href',
      '/sign-in',
    );
    expect(replace).not.toHaveBeenCalled();
  });

  test('a new person gets the details step, filled from Google, with no code step', async () => {
    renderReturn(NEW_PERSON);

    expect(screen.getByLabelText('Email')).toHaveValue('asha.rao@example.com');
    expect(screen.getByLabelText('Email')).toHaveAttribute('readonly');
    expect(screen.getByLabelText(/^First name/)).toHaveValue('Asha');
    expect(screen.getByLabelText(/^Last name/)).toHaveValue('Rao');
    expect(screen.queryByLabelText('Code from the email')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send code' })).not.toBeInTheDocument();
  });

  test('the ticket is taken out of the address, and the step stays', async () => {
    window.history.replaceState(null, '', `/oidc-auth?${NEW_PERSON}`);
    renderReturn(NEW_PERSON);

    await waitFor(() => expect(window.location.search).toBe(''));
    expect(window.location.pathname).toBe('/oidc-auth');
    expect(screen.getByLabelText('Email')).toHaveValue('asha.rao@example.com');
  });

  test('the new person registers with the ticket Google’s return brought, and is signed in', async () => {
    renderReturn(NEW_PERSON);

    await chooseUsernameAndPassword();

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(register).toHaveBeenCalledWith(expect.anything(), {
      username: 'asha.rao',
      emailId: 'asha.rao@example.com',
      firstName: 'Asha',
      lastName: 'Rao',
      password: 'Example1',
      registrationTicket: 'googles-ticket',
    });
  });

  test('once the person is registered, nobody asks whether their username is free', async () => {
    renderReturn(NEW_PERSON);

    await chooseUsernameAndPassword();
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));

    const askedUntilThen = jest.mocked(availabilityOf).mock.calls.length;
    // Longer than the pause after typing: a question that was still to come would be asked now.
    await act(() => new Promise((resolve) => setTimeout(resolve, 600)));
    expect(availabilityOf).toHaveBeenCalledTimes(askedUntilThen);
  });

  test('the Google picture is shown and registered with the person', async () => {
    renderReturn(NEW_PERSON.replace('picture=', `picture=${encodeURIComponent(PICTURE_URL)}`));

    expect(await screen.findByRole('img', { name: 'Your picture from Google' })).toHaveAttribute(
      'src',
      PICTURE,
    );
    expect(fetchPicture).toHaveBeenCalledWith(
      `/api/oidc-picture?url=${encodeURIComponent(PICTURE_URL)}`,
    );
    await chooseUsernameAndPassword();

    await waitFor(() => expect(register).toHaveBeenCalled());
    expect(register.mock.calls[0]?.[1]).toMatchObject({ profilePicture: PICTURE });
  });

  test('the person can leave the picture out', async () => {
    renderReturn(NEW_PERSON.replace('picture=', `picture=${encodeURIComponent(PICTURE_URL)}`));

    await userEvent.click(await screen.findByRole('button', { name: 'Remove picture' }));
    await chooseUsernameAndPassword();

    await waitFor(() => expect(register).toHaveBeenCalled());
    expect(register.mock.calls[0]?.[1]).not.toHaveProperty('profilePicture');
  });

  test('a picture that cannot be fetched is left out, and the sign-up goes on', async () => {
    fetchPicture.mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'Host not allowed' }),
    });
    renderReturn(NEW_PERSON.replace('picture=', `picture=${encodeURIComponent(PICTURE_URL)}`));

    await chooseUsernameAndPassword();

    await waitFor(() => expect(register).toHaveBeenCalled());
    expect(register.mock.calls[0]?.[1]).not.toHaveProperty('profilePicture');
  });

  test('the 15 minutes are over: "Continue with Google" again', async () => {
    register.mockRejectedValue(
      problemOfAnswer(400, {
        status: 400,
        code: 'registration-ticket-invalid',
        title: 'Bad Request',
        detail: 'expired',
      }),
    );
    renderReturn(NEW_PERSON);

    await chooseUsernameAndPassword();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your sign-up took longer than 15 minutes. Continue with Google again.',
    );
    expect(screen.getByRole('link', { name: 'Continue with Google' })).toHaveAttribute(
      'href',
      'http://backend.test/oauth2/authorization/google',
    );
  });

  test('the account’s email is not verified on the platform: on to the verification screen', async () => {
    renderReturn('authenticated=false&error=account-email-not-verified');

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/verify'));
  });

  test.each([
    [
      'email-not-verified',
      'Google has not verified this email address. Use another way to sign in.',
    ],
    ['account-not-active', 'This account is not active. Contact your administrator.'],
    ['authentication-failed', 'Sign-in with Google did not complete. Try again.'],
  ])('error=%s is told, with the way back to sign in', async (error, sentence) => {
    renderReturn(`authenticated=false&error=${error}`);

    expect(await screen.findByRole('alert')).toHaveTextContent(sentence);
    expect(screen.getByRole('link', { name: 'Back to sign in' })).toHaveAttribute(
      'href',
      '/sign-in',
    );
    expect(replace).not.toHaveBeenCalled();
  });
});
