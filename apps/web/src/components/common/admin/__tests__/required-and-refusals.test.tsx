import { render, screen } from '@testing-library/react';
import { TooltipProvider } from '@oxneer/ui';

import ConfirmDialog from '../ConfirmDialog';
import ErrorAlert from '../ErrorAlert';
import { FormField } from '../FormField';
import { TextareaField } from '../TextareaField';
import { TypeToConfirmDialog } from '../TypeToConfirmDialog';

const nothing = () => {};

describe('a required field', () => {
  test('an input says so to a screen reader, and its asterisk is not read', () => {
    render(
      <TooltipProvider>
        <FormField id="name" label="Name" value="" onChange={nothing} required />
      </TooltipProvider>,
    );

    expect(screen.getByLabelText(/Name/)).toHaveAttribute('aria-required', 'true');
    expect(screen.getByText('*')).toHaveAttribute('aria-hidden', 'true');
  });

  test('a field of several lines does too', () => {
    render(<TextareaField id="why" label="Why you decline" value="" onChange={nothing} required />);

    expect(screen.getByLabelText(/Why you decline/)).toHaveAttribute('aria-required', 'true');
    expect(screen.getByText('*')).toHaveAttribute('aria-hidden', 'true');
  });

  test('a field that is not required says nothing of it', () => {
    render(<TextareaField id="note" label="Note" value="" onChange={nothing} />);

    expect(screen.getByLabelText('Note')).not.toHaveAttribute('aria-required');
  });
});

describe('a refusal shown in the page', () => {
  test('is announced when it appears', () => {
    render(<ErrorAlert message="The auction has started." />);

    expect(screen.getByRole('alert')).toHaveTextContent('The auction has started.');
  });
});

describe('the way out of a question', () => {
  test('is "Cancel" unless the question itself is about cancelling', () => {
    render(<ConfirmDialog open title="Delete it?" onConfirm={nothing} onCancel={nothing} />);

    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
  });

  test('can be named, so that "Cancel" does not stand beside "Cancel invitation"', () => {
    render(
      <ConfirmDialog
        open
        title="Cancel the invitation?"
        confirmLabel="Cancel invitation"
        cancelLabel="Keep invitation"
        onConfirm={nothing}
        onCancel={nothing}
      />,
    );

    expect(screen.getByRole('button', { name: 'Keep invitation' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  });

  test('can be named in a question answered by typing a name too', () => {
    render(
      <TypeToConfirmDialog
        open
        title="Cancel auction?"
        description="This can’t be undone."
        confirmText="Steel coils"
        confirmLabel="Cancel auction"
        cancelLabel="Keep auction"
        onCancel={nothing}
        onConfirm={async () => true}
      />,
    );

    expect(screen.getByRole('button', { name: 'Keep auction' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  });
});
