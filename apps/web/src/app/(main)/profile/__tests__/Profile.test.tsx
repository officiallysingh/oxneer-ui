import {
  availabilityOf,
  getSession,
  problemOfAnswer,
  updateOwnProfile,
  type SessionInfo,
} from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { toast, TooltipProvider } from '@oxneer/ui';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { createQueryClient } from '@/lib/query-client';
import { signInUrl } from '@/lib/routes';
import { sessionQueries } from '@/queries/session';

import { Profile } from '../_components/Profile';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  availabilityOf: jest.fn(),
  getSession: jest.fn(),
  updateOwnProfile: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));
jest.mock('@/components/common/bank', () => ({
  BankAccountsCard: () => <div data-testid="bank-accounts" />,
}));

// The picker draws on a canvas, which this environment has not. It stands here as two buttons.
const CHOSEN_PICTURE = 'data:image/jpeg;base64,AAAA';
jest.mock('@/components/common/admin/AvatarUpload', () => ({
  AvatarUpload: (props: {
    value?: string | null;
    savedAddress?: string | null;
    error?: string;
    onChange: (dataUrl: string | undefined) => void;
  }) => (
    <div>
      <output aria-label="Picture shown">{props.value ?? props.savedAddress ?? 'none'}</output>
      <button type="button" onClick={() => props.onChange(CHOSEN_PICTURE)}>
        Choose picture
      </button>
      <button type="button" onClick={() => props.onChange(undefined)}>
        Remove picture
      </button>
      {props.error && <p>{props.error}</p>}
    </div>
  ),
}));

const replace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

const readSession = jest.mocked(getSession);
const save = jest.mocked(updateOwnProfile);
const askAvailability = jest.mocked(availabilityOf);

const NOT_SIGNED_IN = recordedAnswer('189-me-not-signed-in.json');
const SAVED_PICTURE = '/api/v1/users/me/profile-picture?v=1';
const ASHA: SessionInfo = {
  ...(recordedAnswer('181-me-participant.json').body as SessionInfo),
  username: 'asha.rao',
  emailId: 'asha.rao@example.com',
  firstName: 'Asha',
  lastName: 'Rao',
  mobileNo: '9876543210',
  profilePictureUrl: SAVED_PICTURE,
};

// As the backend answered them (recorded in packages/api/src/account/__tests__/answers).
const MOBILE_TAKEN = problemOfAnswer(409, {
  status: 409,
  code: 'conflict',
  title: 'Conflict',
  detail: 'The request conflicts with existing data',
});
const PICTURE_REFUSED = problemOfAnswer(400, {
  status: 400,
  code: 'method-argument-not-valid-exception',
  title: 'Bad Request',
  detail: 'Request validation failed',
  violations: [
    {
      code: '400',
      message: 'The profile picture must be a JPEG, PNG or WebP image of at most 100 KB',
      details: 'Invalid value for property profilePicture',
    },
  ],
});

const SERVER_FAILED = problemOfAnswer(500, {
  status: 500,
  code: 'internal-server-error',
  title: 'Internal Server Error',
  detail: 'Something went wrong on our side',
});

let client: QueryClient;
let toldSaved: jest.SpyInstance;

beforeEach(() => {
  client = createQueryClient(() => ({
    sessionEnded: jest.fn(),
    notSignedIn: jest.fn(),
    passwordChangeRequired: jest.fn(),
    accessDenied: jest.fn(),
    changedAtTheSameMoment: jest.fn(),
  }));
  readSession.mockResolvedValue(ASHA);
  save.mockResolvedValue(undefined);
  toldSaved = jest.spyOn(toast, 'success').mockImplementation(() => '');
  jest.spyOn(toast, 'error').mockImplementation(() => '');
});

afterEach(() => {
  client.clear();
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

function renderProfile() {
  render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <Profile />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

const field = (name: string | RegExp) => screen.findByRole('textbox', { name });
const saveButton = () => screen.getByRole('button', { name: 'Save changes' });

async function retype(name: string | RegExp, value: string) {
  const input = await field(name);
  await userEvent.clear(input);
  if (value) await userEvent.type(input, value);
}

describe('a person’s own profile', () => {
  test('shows the person as the backend holds them; nothing to save yet', async () => {
    renderProfile();

    expect(await screen.findByRole('heading', { level: 1, name: 'Asha Rao' })).toBeInTheDocument();
    expect(await field(/^First name/)).toHaveValue('Asha');
    expect(await field(/^Last name/)).toHaveValue('Rao');
    expect(await field(/^Mobile number/)).toHaveValue('9876543210');
    expect(await field(/^Username/)).toHaveValue('asha.rao');
    expect(await field(/^Username/)).toHaveAttribute('readonly');
    expect(await field(/^Email/)).toHaveValue('asha.rao@example.com');
    expect(screen.getByLabelText('Picture shown')).toHaveTextContent(SAVED_PICTURE);
    expect(saveButton()).toBeDisabled();
  });

  test('a copy read earlier is not what the form starts from', async () => {
    // Read a minute ago. Written without a time it is read "now", and when the page opens in
    // that same millisecond the copy counts as read for this visit: the test then failed now and
    // then, on a machine fast enough.
    client.setQueryData(
      ['session'],
      { ...ASHA, firstName: 'Old' },
      { updatedAt: Date.now() - 60_000 },
    );
    const cached = client.getQueryCache().findAll()[0];
    readSession.mockResolvedValue({ ...ASHA, firstName: 'Fresh' });
    renderProfile();

    expect(await field(/^First name/)).toHaveValue('Fresh');
    // The key this test wrote to is the session's own.
    expect(cached?.state.data).toMatchObject({ firstName: 'Fresh' });
  });

  test('only what was changed is sent; then the person is read again and the form is at rest', async () => {
    renderProfile();
    await retype(/^Last name/, 'Rao Iyer');
    readSession.mockResolvedValue({ ...ASHA, lastName: 'Rao Iyer' });

    await userEvent.click(saveButton());

    await waitFor(() => expect(toldSaved).toHaveBeenCalledWith('Profile saved'));
    expect(save).toHaveBeenCalledWith(expect.anything(), { lastName: 'Rao Iyer' });
    expect(await field(/^Last name/)).toHaveValue('Rao Iyer');
    await waitFor(() => expect(saveButton()).toBeDisabled());
  });

  test('a broken rule is told at its field and nothing is sent', async () => {
    renderProfile();
    await retype(/^First name/, 'A1');

    await userEvent.click(saveButton());

    expect(
      await screen.findByText('Use letters only, with one space between names'),
    ).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
  });

  test('a saved mobile number cannot be taken away', async () => {
    renderProfile();
    await retype(/^Mobile number/, '');

    await userEvent.click(saveButton());

    expect(
      await screen.findByText('A mobile number can be replaced, but not removed'),
    ).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
  });

  test('a mobile number another account has is told at its field', async () => {
    save.mockRejectedValue(MOBILE_TAKEN);
    askAvailability.mockResolvedValue('taken');
    renderProfile();
    await retype(/^Mobile number/, '9876543211');

    await userEvent.click(saveButton());

    expect(await screen.findByText('This mobile number is already registered')).toBeInTheDocument();
    expect(askAvailability).toHaveBeenCalledWith(expect.anything(), { mobileNo: '9876543211' });
    expect(toast.error).not.toHaveBeenCalled();
  });

  test('a conflict nothing can name is said in the platform’s sentence', async () => {
    save.mockRejectedValue(MOBILE_TAKEN);
    askAvailability.mockResolvedValue('free');
    renderProfile();
    await retype(/^Mobile number/, '9876543211');

    await userEvent.click(saveButton());

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('The request conflicts with existing data'),
    );
  });

  test('a chosen picture is sent as it is, and the platform’s refusal is told by the picture', async () => {
    save.mockRejectedValue(PICTURE_REFUSED);
    renderProfile();
    await userEvent.click(await screen.findByRole('button', { name: 'Choose picture' }));
    expect(screen.getByLabelText('Picture shown')).toHaveTextContent(CHOSEN_PICTURE);

    await userEvent.click(saveButton());

    expect(
      await screen.findByText(
        'The profile picture must be a JPEG, PNG or WebP image of at most 100 KB',
      ),
    ).toBeInTheDocument();
    expect(save).toHaveBeenCalledWith(expect.anything(), { profilePicture: CHOSEN_PICTURE });
  });

  test('a picture taken away is sent as an empty text', async () => {
    renderProfile();
    await userEvent.click(await screen.findByRole('button', { name: 'Remove picture' }));
    expect(screen.getByLabelText('Picture shown')).toHaveTextContent('none');
    readSession.mockResolvedValue({ ...ASHA, profilePictureUrl: null });

    await userEvent.click(saveButton());

    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(expect.anything(), { profilePicture: '' }),
    );
    await waitFor(() => expect(saveButton()).toBeDisabled());
  });

  test('"Discard" puts back what is saved', async () => {
    renderProfile();
    await retype(/^First name/, 'Ashaa');

    await userEvent.click(screen.getByRole('button', { name: 'Discard' }));

    expect(await field(/^First name/)).toHaveValue('Asha');
    expect(saveButton()).toBeDisabled();
  });

  test('nobody signed in: to the sign-in page, and back here afterwards', async () => {
    readSession.mockRejectedValue(problemOfAnswer(NOT_SIGNED_IN.status, NOT_SIGNED_IN.body));
    renderProfile();

    await waitFor(() => expect(replace).toHaveBeenCalledWith(signInUrl('/profile')));
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  test('a later read that fails leaves the page and what is typed into it', async () => {
    renderProfile();
    await retype(/^First name/, 'Ashaa');

    readSession.mockRejectedValueOnce(SERVER_FAILED);
    await act(() => client.refetchQueries({ queryKey: sessionQueries.me().queryKey }));

    expect(await field(/^First name/)).toHaveValue('Ashaa');
    expect(screen.queryByRole('button', { name: /try again/i })).not.toBeInTheDocument();
    expect(saveButton()).toBeEnabled();
  });

  test('a save is a save, also when the person cannot be read again after it', async () => {
    renderProfile();
    await retype(/^First name/, 'Ashaa');

    readSession.mockRejectedValueOnce(SERVER_FAILED);
    await userEvent.click(saveButton());

    await waitFor(() => expect(toldSaved).toHaveBeenCalledWith('Profile saved'));
    expect(toast.error).not.toHaveBeenCalled();
    expect(await field(/^First name/)).toHaveValue('Ashaa');
    expect(saveButton()).toBeDisabled();
  });

  test('a read that failed says so and can be tried again', async () => {
    readSession.mockRejectedValueOnce(SERVER_FAILED);
    renderProfile();

    await userEvent.click(await screen.findByRole('button', { name: /try again/i }));

    expect(await field(/^First name/)).toHaveValue('Asha');
  });
});
