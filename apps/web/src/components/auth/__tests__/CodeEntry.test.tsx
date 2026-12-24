import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CodeEntry } from '../CodeEntry';
import { prepareJsdomForCodeEntry } from '../testing/code-entry-in-jsdom';

beforeAll(prepareJsdomForCodeEntry);

type Props = React.ComponentProps<typeof CodeEntry>;

function renderEntry(props: Partial<Props> = {}) {
  const onSubmit = jest.fn<Promise<unknown>, [string]>().mockResolvedValue(undefined);
  const onResend = jest.fn();
  const all: Props = {
    id: 'code',
    error: null,
    submitLabel: 'Verify email',
    busyLabel: 'Verifying…',
    isBusy: false,
    onSubmit,
    onResend,
    isResending: false,
    resendSecondsLeft: 0,
    ...props,
  };
  const view = render(<CodeEntry {...all} />);
  return {
    onSubmit: all.onSubmit as typeof onSubmit,
    onResend,
    rerender: (next: Partial<Props>) => view.rerender(<CodeEntry {...all} {...next} />),
  };
}

const entry = () => screen.getByLabelText('Code from the email');

describe('CodeEntry', () => {
  test('takes six digits and nothing else, and sends them with the button', async () => {
    const { onSubmit } = renderEntry();

    await userEvent.type(entry(), '48a2913');
    // A letter is not taken; the seventh digit has no place.
    expect(entry()).toHaveValue('482913');

    await userEvent.click(screen.getByRole('button', { name: 'Verify email' }));
    expect(onSubmit).toHaveBeenCalledWith('482913');
  });

  test('the button waits for all six digits, and Enter sends them too', async () => {
    const { onSubmit } = renderEntry();

    await userEvent.type(entry(), '48291');
    expect(screen.getByRole('button', { name: 'Verify email' })).toBeDisabled();
    await userEvent.keyboard('{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();

    await userEvent.type(entry(), '3{Enter}');
    expect(onSubmit).toHaveBeenCalledWith('482913');
  });

  test('a refused code is cleared and the cursor is back in the field', async () => {
    const onSubmit = jest.fn().mockRejectedValue(new Error('refused'));
    renderEntry({ onSubmit });

    await userEvent.type(entry(), '000000');
    await userEvent.click(screen.getByRole('button', { name: 'Verify email' }));

    await waitFor(() => expect(entry()).toHaveValue(''));
    expect(entry()).toHaveFocus();
  });

  test('says what was refused, and marks the field', () => {
    renderEntry({ error: 'That code is not right. Check the email and try again.' });

    expect(screen.getByRole('alert')).toHaveTextContent('That code is not right.');
    expect(entry()).toBeInvalid();
  });

  test('while the code is tried, nothing can be typed or sent twice', () => {
    renderEntry({ isBusy: true });

    expect(entry()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Verifying…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Send again' })).toBeDisabled();
  });

  test('another code waits for the minute, then drops the digits typed for the old one', async () => {
    const { onResend, rerender } = renderEntry({ resendSecondsLeft: 42 });

    expect(screen.getByRole('button', { name: 'Send again in 42 s' })).toBeDisabled();

    rerender({ resendSecondsLeft: 0 });
    await userEvent.type(entry(), '482');
    await userEvent.click(screen.getByRole('button', { name: 'Send again' }));

    expect(onResend).toHaveBeenCalledTimes(1);
    expect(entry()).toHaveValue('');
  });
});
