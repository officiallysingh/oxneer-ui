import { changeOwnPassword, problemOfAnswer } from '@oxneer/api';
import { TooltipProvider } from '@oxneer/ui';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { createQueryClient, takeSignInNotice } from '@/lib/query-client';
import { signInUrl } from '@/lib/routes';

import { PasswordSection } from '../_components/PasswordSection';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  changeOwnPassword: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const replace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

const change = jest.mocked(changeOwnPassword);
const CURRENT = 'Current1';
const CHOSEN = 'Example1';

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
  change.mockResolvedValue(undefined);
});

afterEach(() => {
  client.clear();
  jest.clearAllMocks();
});

function renderSection() {
  render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <PasswordSection />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

async function openDialog() {
  await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
  return screen.findByRole('dialog', { name: 'Change password' });
}

async function fill(dialog: HTMLElement, current: string, chosen: string) {
  await userEvent.type(within(dialog).getByLabelText(/^Current password/), current);
  await userEvent.type(within(dialog).getByLabelText(/^New password/), chosen);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Change password' }));
}

describe('changing the password from the profile', () => {
  test('the dialog says before the change that it signs the person out everywhere', async () => {
    renderSection();

    const dialog = await openDialog();

    expect(within(dialog).getByText(/you are signed out everywhere/i)).toBeInTheDocument();
  });

  test('the change ends the session: the sign-in page says so, and leads back to the profile', async () => {
    renderSection();

    await fill(await openDialog(), CURRENT, CHOSEN);

    await waitFor(() => expect(replace).toHaveBeenCalledWith(signInUrl('/profile')));
    expect(change).toHaveBeenCalledWith(expect.anything(), {
      oldPassword: CURRENT,
      newPassword: CHOSEN,
    });
    // The same sentence as after the change of a mailed password.
    expect(takeSignInNotice()).toBe('Password changed. Sign in with your new password.');
  });

  test('a wrong current password is told at its field, and the person stays signed in', async () => {
    change.mockRejectedValue(
      problemOfAnswer(400, {
        status: 400,
        code: 'password-change-old-password-wrong',
        title: 'Bad Request',
        detail: 'The current password is not correct',
      }),
    );
    renderSection();

    const dialog = await openDialog();
    await fill(dialog, 'Wrong1xx', CHOSEN);

    expect(await within(dialog).findByText('The current password is wrong')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
    expect(takeSignInNotice()).toBeNull();
  });

  test('the current password is asked for by its name here', async () => {
    renderSection();

    const dialog = await openDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Change password' }));

    expect(await within(dialog).findByText('Enter the current password')).toBeInTheDocument();
    expect(change).not.toHaveBeenCalled();
  });

  test('what was typed is gone when the dialog is closed', async () => {
    renderSection();
    const dialog = await openDialog();
    await userEvent.type(within(dialog).getByLabelText(/^Current password/), CURRENT);

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    expect(within(await openDialog()).getByLabelText(/^Current password/)).toHaveValue('');
  });
});
