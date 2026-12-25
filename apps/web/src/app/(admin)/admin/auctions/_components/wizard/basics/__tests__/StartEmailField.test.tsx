import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';

import type { BasicsState } from '../../../../_lib/wizard/types';
import { StartEmailField } from '../StartEmailField';

type StartEmailOfAForm = Pick<BasicsState, 'startEmail' | 'startEmailMinutes'>;

function FieldOfAForm({ first, error }: { first: StartEmailOfAForm; error?: string }) {
  const [form, setForm] = useState(first);
  return (
    <StartEmailField
      form={form}
      error={error}
      onChange={(patch) => setForm((held) => ({ ...held, ...patch }))}
    />
  );
}

const OFF: StartEmailOfAForm = { startEmail: 'OFF', startEmailMinutes: '' };

describe('when the "auction starts" email goes out', () => {
  test('off: no minutes to enter, and nobody gets it', () => {
    render(<FieldOfAForm first={OFF} />);

    expect(screen.getByLabelText(/Auction starts/)).toHaveValue('OFF');
    expect(screen.queryByLabelText('Minutes before the start')).not.toBeInTheDocument();
    expect(screen.getByText('Nobody gets an email about the start.')).toBeInTheDocument();
  });

  test('at the start: it says who gets it', async () => {
    render(<FieldOfAForm first={OFF} />);

    await userEvent.selectOptions(screen.getByLabelText(/Auction starts/), 'AT_START');

    expect(
      screen.getByText('Sent at the start, to the participants who may make offers.'),
    ).toBeInTheDocument();
  });

  test('before the start: the minutes are entered, with the least the backend takes', async () => {
    render(<FieldOfAForm first={OFF} />);

    await userEvent.selectOptions(screen.getByLabelText(/Auction starts/), 'BEFORE');
    const minutes = screen.getByLabelText('Minutes before the start');
    await userEvent.type(minutes, '30');

    expect(minutes).toHaveValue(30);
    expect(minutes).toHaveAttribute('min', '5');
    expect(screen.getByText(/to every participant who joined. At least 5 minutes./)).toBeVisible();
  });

  test('a refusal is shown in place of the hint', () => {
    render(
      <FieldOfAForm
        first={{ startEmail: 'BEFORE', startEmailMinutes: '2' }}
        error="The email about the start comes at the start or at least 5 minutes before it"
      />,
    );

    expect(
      screen.getByText(
        'The email about the start comes at the start or at least 5 minutes before it',
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Minutes before the start')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });
});
