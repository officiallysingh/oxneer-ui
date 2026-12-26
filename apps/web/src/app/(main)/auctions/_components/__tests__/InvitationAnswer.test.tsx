import { fireEvent, render, screen, within } from '@testing-library/react';

import type { InvitationAnswer as Answer } from '../../_hooks/useInvitationAnswer';
import { InvitationAnswer } from '../InvitationAnswer';

const accept = jest.fn();
const decline = jest.fn();

const DECLINING = {
  decline,
  isDeclining: false,
  isDeclined: false,
  wasDeclinedBefore: false,
  refusal: null,
};

function answerWith(part: Partial<Answer> = {}): Answer {
  return {
    knownCode: '482913',
    accept,
    isAccepting: false,
    codeRefusal: null,
    declining: DECLINING,
    ...part,
  };
}

const show = (part: Partial<Answer> = {}) => render(<InvitationAnswer answer={answerWith(part)} />);
const acceptButton = () => screen.getByRole('button', { name: /Accept/ });
const codeField = () => screen.getByLabelText('Invitation code');
const reasonField = () => screen.getByLabelText(/Why you decline/);

function openDecline() {
  fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
  return screen.getByRole('dialog', { name: 'Decline this invitation?' });
}

beforeEach(() => {
  accept.mockReset();
  decline.mockReset();
});

describe('accepting with the code the page knows', () => {
  test('is one click, and no code is asked for', () => {
    show();

    expect(screen.queryByLabelText('Invitation code')).not.toBeInTheDocument();
    fireEvent.click(acceptButton());

    expect(accept).toHaveBeenCalledTimes(1);
    expect(accept).toHaveBeenCalledWith('482913');
  });

  test('after a code that was refused, a newer code the page has is offered with what happened', () => {
    show({ knownCode: '222222', codeRefusal: 'This code is not right.' });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'This invitation was sent again meanwhile, with a new code that this page has now. Accept once more.',
    );
    expect(screen.queryByLabelText('Invitation code')).not.toBeInTheDocument();
    fireEvent.click(acceptButton());

    expect(accept).toHaveBeenCalledWith('222222');
  });

  test('nothing is said of a refusal where there was none', () => {
    show();

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('says that it is accepting, and takes no second click or a decline meanwhile', () => {
    show({ isAccepting: true });

    expect(acceptButton()).toHaveTextContent('Accepting…');
    expect(acceptButton()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Decline' })).toBeDisabled();
  });
});

describe('accepting with a typed code', () => {
  test('where the page knows none, the six digits of the email are asked for and sent', () => {
    show({ knownCode: null });

    fireEvent.change(codeField(), { target: { value: ' 482913 ' } });
    fireEvent.click(acceptButton());

    expect(accept).toHaveBeenCalledWith('482913');
    expect(screen.getByText('The 6-digit code of your invitation email.')).toBeInTheDocument();
  });

  test('what is no code is not sent, and said once the person has tried', () => {
    show({ knownCode: null });

    fireEvent.change(codeField(), { target: { value: '4829' } });
    expect(screen.queryByText('Type the 6 digits of the code.')).not.toBeInTheDocument();
    fireEvent.click(acceptButton());

    expect(accept).not.toHaveBeenCalled();
    expect(screen.getByText('Type the 6 digits of the code.')).toBeInTheDocument();
    expect(codeField()).toHaveAttribute('aria-invalid', 'true');
  });

  test('a code the backend called wrong is said aloud above the field', () => {
    show({ knownCode: null, codeRefusal: 'This code is not right.' });

    expect(screen.getByRole('alert')).toHaveTextContent('This code is not right.');
    expect(codeField()).toHaveValue('');
  });

  test('the field takes digits from a phone’s keypad and a code offered by the mail app', () => {
    show({ knownCode: null });

    expect(codeField()).toHaveAttribute('inputmode', 'numeric');
    expect(codeField()).toHaveAttribute('autocomplete', 'one-time-code');
    expect(codeField()).toHaveAttribute('maxlength', '6');
  });
});

describe('declining', () => {
  test('asks for the reason in a dialog, and sends it without the spaces around it', () => {
    show();

    const dialog = openDecline();
    fireEvent.change(reasonField(), { target: { value: '  Not interested this time  ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Decline invitation' }));

    expect(decline).toHaveBeenCalledTimes(1);
    expect(decline).toHaveBeenCalledWith('Not interested this time');
    expect(accept).not.toHaveBeenCalled();
  });

  test('a reason that is too short is not sent, and said once the person has tried', () => {
    show();

    const dialog = openDecline();
    fireEvent.change(reasonField(), { target: { value: 'Busy' } });
    expect(screen.queryByText('Write at least 5 characters.')).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Decline invitation' }));

    expect(decline).not.toHaveBeenCalled();
    expect(screen.getByText('Write at least 5 characters.')).toBeInTheDocument();
    expect(reasonField()).toHaveFocus();
  });

  test('"Keep the invitation" leaves the dialog and declines nothing', () => {
    show();

    const dialog = openDecline();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Keep the invitation' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(decline).not.toHaveBeenCalled();
  });

  test('Escape leaves the dialog too, but not while the decline is on its way', () => {
    const shown = show();
    fireEvent.keyDown(openDecline(), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    shown.rerender(
      <InvitationAnswer answer={answerWith({ declining: { ...DECLINING, isDeclining: true } })} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Decline', hidden: true }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test('sending the reason does not send the code typed beside it', () => {
    show({ knownCode: null });
    fireEvent.change(codeField(), { target: { value: '482913' } });

    const dialog = openDecline();
    fireEvent.change(reasonField(), { target: { value: 'Not interested this time' } });
    fireEvent.submit(
      within(dialog).getByRole('button', { name: 'Decline invitation' }).closest('form')!,
    );

    expect(decline).toHaveBeenCalledTimes(1);
    expect(accept).not.toHaveBeenCalled();
  });

  test('a refusal is said in the dialog, which stays open', () => {
    show({ declining: { ...DECLINING, refusal: 'This invitation can no longer be declined.' } });

    const dialog = openDecline();

    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'This invitation can no longer be declined.',
    );
  });

  test('while it declines, nothing in the dialog takes a second answer', () => {
    show({ declining: { ...DECLINING, isDeclining: true } });

    const dialog = openDecline();

    expect(within(dialog).getByRole('button', { name: 'Declining…' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Keep the invitation' })).toBeDisabled();
    expect(reasonField()).toBeDisabled();
  });

  test('the dialog is gone once the invitation is declined', () => {
    const shown = show();
    openDecline();

    shown.rerender(
      <InvitationAnswer answer={answerWith({ declining: { ...DECLINING, isDeclined: true } })} />,
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('is not offered where nothing proves whose invitation it is', () => {
    show({ declining: null });

    expect(screen.queryByRole('button', { name: 'Decline' })).not.toBeInTheDocument();
    expect(acceptButton()).toBeInTheDocument();
  });
});
