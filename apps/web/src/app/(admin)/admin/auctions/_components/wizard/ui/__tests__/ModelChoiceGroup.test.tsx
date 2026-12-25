import { listChoices, type Choice } from '@oxneer/api';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { newQueryClient, refused, renderOnPage } from '../../../../testing/auction-testing';
import { ModelChoiceGroup } from '../ModelChoiceGroup';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  listChoices: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const readChoices = jest.mocked(listChoices);

// The labels are the backend's (answers/model-direction-types-200.json).
const DIRECTIONS: Choice[] = [
  { name: 'FORWARD', label: 'Forward/Ascending Price - Sell side' },
  { name: 'REVERSE', label: 'Reverse/Descending Price - Buy side' },
];

function showDirections(value = 'FORWARD', client = newQueryClient()) {
  const onChange = jest.fn();
  const view = renderOnPage(
    client,
    <ModelChoiceGroup list="directions" label="Direction" value={value} onChange={onChange} />,
  );
  return { onChange, client, ...view };
}

beforeEach(() => {
  readChoices.mockReset();
});

describe('a choice among those the backend lists', () => {
  test('offers what the list answered, in its order and in the platform’s words', async () => {
    readChoices.mockResolvedValue(DIRECTIONS);

    showDirections();

    const group = await screen.findByRole('radiogroup', { name: 'Direction' });
    const options = await screen.findAllByRole('radio');
    expect(group).toBeInTheDocument();
    expect(options.map((option) => option.textContent)).toEqual([
      'Forward/Ascending Price - Sell side',
      'Reverse/Descending Price - Buy side',
    ]);
    expect(readChoices).toHaveBeenCalledWith(expect.anything(), 'directions');
  });

  test('marks the saved name and sends the name of what is picked', async () => {
    readChoices.mockResolvedValue(DIRECTIONS);
    const { onChange } = showDirections('FORWARD');

    const forward = await screen.findByRole('radio', { name: /Forward/ });
    expect(forward).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: /Reverse/ }));

    expect(onChange).toHaveBeenCalledWith('REVERSE');
  });

  test('a value the backend adds is offered without a change here', async () => {
    readChoices.mockResolvedValue([...DIRECTIONS, { name: 'TWO_SIDED', label: 'Two sided' }]);

    showDirections();

    expect(await screen.findByRole('radio', { name: 'Two sided' })).toBeInTheDocument();
  });

  test('while the list is read: a placeholder, and nothing to pick', () => {
    readChoices.mockReturnValue(new Promise(() => {}));

    showDirections();

    expect(screen.getByLabelText('Loading the choices for Direction')).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  test('the list is read once for the session: a second screen asks nothing', async () => {
    readChoices.mockResolvedValue(DIRECTIONS);
    const first = showDirections();
    await screen.findAllByRole('radio');
    first.unmount();

    showDirections('REVERSE', first.client);

    expect(screen.getByRole('radio', { name: /Reverse/ })).toBeChecked();
    expect(readChoices).toHaveBeenCalledTimes(1);
  });

  test('the list could not be read: it says so, and "Try again" reads it', async () => {
    readChoices.mockRejectedValueOnce(refused(500, 'internal-error', 'Something went wrong'));
    readChoices.mockResolvedValue(DIRECTIONS);

    showDirections();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The choices for "Direction" could not be read.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(screen.getAllByRole('radio')).toHaveLength(2));
  });
});
