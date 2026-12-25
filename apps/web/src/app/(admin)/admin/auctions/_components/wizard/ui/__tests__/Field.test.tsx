import { render, screen } from '@testing-library/react';

import { LengthFields } from '../LengthFields';
import { Field } from '../wizard-ui';

const noop = () => {};

describe('a field of the setup with what is wrong with it', () => {
  test('the control is marked and described by the problem, so a screen reader says it at the field', () => {
    render(
      <Field label="Currency" htmlFor="currency" error="INR is the only currency for now.">
        <div>
          <input id="currency" aria-describedby="currency-hint" />
          <p id="currency-hint">What every amount is in.</p>
        </div>
      </Field>,
    );

    const control = screen.getByLabelText('Currency');
    expect(control).toBeInvalid();
    // The problem joins what already describes the control.
    expect(control).toHaveAccessibleDescription(
      'What every amount is in. INR is the only currency for now.',
    );
  });

  test('once the problem is gone the control is as it was', () => {
    const field = (error?: string) => (
      <Field label="Currency" htmlFor="currency" error={error}>
        <input id="currency" aria-describedby="currency-hint" />
        <p id="currency-hint">What every amount is in.</p>
      </Field>
    );
    const { rerender } = render(field('INR is the only currency for now.'));

    rerender(field());

    const control = screen.getByLabelText('Currency');
    expect(control).toBeValid();
    expect(control).toHaveAccessibleDescription('What every amount is in.');
  });

  test('a field of several controls, each named by what holds them, shows the problem as before', () => {
    render(
      <Field label="Runs for" error="Enter a length.">
        <LengthFields name="Runs for" length="PT1H30M" onChange={noop} />
      </Field>,
    );

    expect(screen.getByText('Enter a length.')).toBeInTheDocument();
    // "Hours" and "Minutes" alone say nothing: the two are a group named by what the length is of.
    const group = screen.getByRole('group', { name: 'Runs for' });
    expect(group).toContainElement(screen.getByLabelText('Minutes'));
  });
});
