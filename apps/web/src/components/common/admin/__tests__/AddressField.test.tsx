/**
 * An address and the lookup of its PIN code, on what the backend answered for 400001 (Mumbai,
 * six areas) and for a PIN code it does not know. The calls are mocked here.
 */
import { useEffect, useState } from 'react';
import {
  getCityOfPinCode,
  listAreasOfPinCode,
  problemOfAnswer,
  type Area,
  type City,
} from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { createQueryClient } from '@/lib/query-client';

import { AddressField, type AddressValue } from '../AddressField';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getCityOfPinCode: jest.fn(),
  listAreasOfPinCode: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const readCity = jest.mocked(getCityOfPinCode);
const readAreas = jest.mocked(listAreasOfPinCode);

const mumbai = recordedAnswer('220-city-of-pin-code.json').body as City;
const areasOfMumbai = recordedAnswer('221-areas-of-pin-code.json').body as Area[];

function cityNotFound() {
  const answer = recordedAnswer('222-city-of-pin-code-not-found.json');
  return problemOfAnswer(answer.status, answer.body);
}

/** An answer the test gives when it chooses to. */
function pending<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

/** The address the field holds now, for the test to read. */
const holder: { values: AddressValue } = { values: {} };
const held = () => holder.values;

function Filled({ initial = {}, disabled }: { initial?: AddressValue; disabled?: boolean }) {
  const [address, setAddress] = useState<AddressValue>(initial);
  useEffect(() => {
    holder.values = address;
  });
  return <AddressField value={address} onChange={setAddress} disabled={disabled} />;
}

function show(props: { initial?: AddressValue; disabled?: boolean } = {}) {
  const client = createQueryClient(() => ({
    sessionEnded: jest.fn(),
    notSignedIn: jest.fn(),
    passwordChangeRequired: jest.fn(),
    accessDenied: jest.fn(),
    changedAtTheSameMoment: jest.fn(),
  }));
  return render(
    <QueryClientProvider client={client}>
      <Filled {...props} />
    </QueryClientProvider>,
  );
}

const pinCode = () => screen.getByRole('textbox', { name: /PIN code/ });
const city = () => screen.getByRole('textbox', { name: /Town or city/ });
const state = () => screen.getByRole('textbox', { name: /State/ });

beforeAll(() => {
  // What a dropdown of Radix asks of the browser and jsdom does not have.
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => {};
});

beforeEach(() => {
  jest.clearAllMocks();
  holder.values = {};
  readCity.mockResolvedValue(mumbai);
  readAreas.mockResolvedValue(areasOfMumbai);
});

describe('the lookup of a PIN code', () => {
  test('a whole PIN code fills the city and the state', async () => {
    const user = userEvent.setup();
    show();

    await user.type(pinCode(), '400001');

    await waitFor(() => expect(city()).toHaveValue('Mumbai'));
    expect(state()).toHaveValue('Maharashtra');
    expect(held()).toMatchObject({ pinCode: '400001', city: 'Mumbai', state: 'Maharashtra' });
    expect(readCity).toHaveBeenCalledTimes(1);
    expect(readCity).toHaveBeenCalledWith(expect.anything(), '400001');
    expect(screen.getByRole('status')).toHaveTextContent(
      'City and state filled in from the PIN code.',
    );
  });

  test('nothing is looked up before the PIN code is whole', async () => {
    const user = userEvent.setup();
    show();

    await user.type(pinCode(), '40000');

    expect(readCity).not.toHaveBeenCalled();
    expect(readAreas).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).toBeNull();
  });

  test('only six digits are taken, and none that starts with a zero is looked up', async () => {
    const user = userEvent.setup();
    show();

    await user.type(pinCode(), '0a12-3456789');

    expect(pinCode()).toHaveValue('012345');
    expect(readCity).not.toHaveBeenCalled();
  });

  test('the area is picked from the areas that share the PIN code', async () => {
    const user = userEvent.setup();
    show();
    await user.type(pinCode(), '400001');

    await user.click(await screen.findByRole('combobox', { name: /Area/ }));
    await user.click(await screen.findByRole('option', { name: 'Bazargate' }));

    expect(held().area).toBe('Bazargate');
    expect(held().city).toBe('Mumbai');
  });

  test('an area the list does not have can be typed', async () => {
    const user = userEvent.setup();
    show();
    await user.type(pinCode(), '400001');

    await user.click(await screen.findByRole('combobox', { name: /Area/ }));
    await user.click(await screen.findByRole('option', { name: 'My area is not listed' }));
    await user.type(screen.getByRole('textbox', { name: /Area/ }), 'Fort');

    expect(held().area).toBe('Fort');
  });

  test('the one area of a PIN code is filled in', async () => {
    const user = userEvent.setup();
    readAreas.mockResolvedValue([areasOfMumbai[0] as Area]);
    show();

    await user.type(pinCode(), '400001');

    await waitFor(() => expect(held().area).toBe(areasOfMumbai[0]?.name));
  });

  test('a PIN code the backend knows no city for: the person enters city and state', async () => {
    const user = userEvent.setup();
    readCity.mockRejectedValue(cityNotFound());
    readAreas.mockResolvedValue([]);
    show();

    await user.type(pinCode(), '999999');

    expect(await screen.findByRole('status')).toHaveTextContent(
      'No city is known for this PIN code. Enter the city and the state yourself.',
    );
    expect(pinCode()).toHaveAccessibleDescription(/No city is known/);
    await user.type(city(), 'Leh');
    await user.type(state(), 'Ladakh');
    await user.type(screen.getByRole('textbox', { name: /Area/ }), 'Main Bazaar');
    expect(held()).toMatchObject({
      pinCode: '999999',
      city: 'Leh',
      state: 'Ladakh',
      area: 'Main Bazaar',
    });
  });

  test('a lookup that did not answer says so, and the fields stay open', async () => {
    const user = userEvent.setup();
    readCity.mockRejectedValue(new TypeError('Failed to fetch'));
    show();

    await user.type(pinCode(), '400001');

    expect(await screen.findByRole('status', {}, { timeout: 4000 })).toHaveTextContent(
      'The PIN code could not be looked up.',
    );
    expect(city()).toBeEnabled();
  });

  test('the city and the state stay open to typing after they were filled', async () => {
    const user = userEvent.setup();
    show();
    await user.type(pinCode(), '400001');
    await waitFor(() => expect(city()).toHaveValue('Mumbai'));

    await user.clear(city());
    await user.type(city(), 'Bombay');

    expect(held().city).toBe('Bombay');
    expect(held().state).toBe('Maharashtra');
  });

  test('another PIN code clears what belonged to the one before', async () => {
    const user = userEvent.setup();
    show({
      initial: {
        pinCode: '400001',
        area: 'Bazargate',
        city: 'Mumbai',
        state: 'Maharashtra',
        addressLine1: 'Shop 4',
      },
    });

    await user.type(pinCode(), '{Backspace}');

    expect(held()).toEqual({
      pinCode: '40000',
      area: '',
      city: '',
      state: '',
      addressLine1: 'Shop 4',
    });
  });

  test('what was typed while the lookup ran is kept', async () => {
    const user = userEvent.setup();
    const answer = pending<City>();
    readCity.mockReturnValue(answer.promise);
    show();
    await user.type(pinCode(), '400001');

    await user.type(screen.getByRole('textbox', { name: /Flat, house number/ }), 'Shop 4');
    answer.resolve(mumbai);

    await waitFor(() => expect(held().city).toBe('Mumbai'));
    expect(held().addressLine1).toBe('Shop 4');
  });

  test('an answer for a PIN code that was changed meanwhile is not filled in', async () => {
    const user = userEvent.setup();
    const answer = pending<City>();
    readCity.mockReturnValue(answer.promise);
    show();
    await user.type(pinCode(), '400001');

    await user.type(pinCode(), '{Backspace}');
    answer.resolve(mumbai);
    // Long enough for the answer to reach the field.
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));

    expect(screen.queryByRole('status')).toBeNull();
    expect(held().city).toBe('');
    expect(held().pinCode).toBe('40000');
  });
});

describe('a lookup that answers after the field left the screen', () => {
  test('writes nothing', async () => {
    const user = userEvent.setup();
    const answer = pending<City>();
    readCity.mockReturnValue(answer.promise);
    const written = jest.fn();
    function Watched() {
      const [address, setAddress] = useState<AddressValue>({});
      const keep = (next: AddressValue) => {
        written(next);
        setAddress(next);
      };
      return <AddressField value={address} onChange={keep} />;
    }
    const { unmount } = render(
      <QueryClientProvider client={createQueryClient(() => ({}) as never)}>
        <Watched />
      </QueryClientProvider>,
    );
    await user.type(pinCode(), '400001');
    const writesWhileOnScreen = written.mock.calls.length;
    expect(written).toHaveBeenLastCalledWith(expect.objectContaining({ pinCode: '400001' }));

    unmount();
    answer.resolve(mumbai);
    await new Promise((resolve) => setTimeout(resolve, 30));

    expect(written).toHaveBeenCalledTimes(writesWhileOnScreen);
  });
});

describe('the parts of an address', () => {
  test('are kept under the names the backend takes them by', async () => {
    const user = userEvent.setup();
    readAreas.mockResolvedValue([]);
    show();

    await user.type(screen.getByRole('textbox', { name: /Flat, house number/ }), 'Shop 4');
    await user.type(screen.getByRole('textbox', { name: /Street, sector/ }), 'Main Road');
    await user.type(screen.getByRole('textbox', { name: /Landmark/ }), 'Near the clock tower');

    expect(held()).toEqual({
      addressLine1: 'Shop 4',
      addressLine2: 'Main Road',
      landmark: 'Near the clock tower',
    });
  });

  test('a saved address is shown, with its area among the areas of its PIN code', async () => {
    show({
      initial: { pinCode: '400001', area: 'Bazargate', city: 'Mumbai', state: 'Maharashtra' },
    });

    expect(pinCode()).toHaveValue('400001');
    expect(city()).toHaveValue('Mumbai');
    expect(await screen.findByRole('combobox', { name: /Area/ })).toHaveTextContent('Bazargate');
    // Showing it looks nothing up: the city and the state are the record's own.
    expect(readCity).not.toHaveBeenCalled();
  });

  test('what is no address is shown as an empty one', () => {
    render(
      <QueryClientProvider client={createQueryClient(() => ({}) as never)}>
        <AddressField value="12 Main Road" onChange={() => {}} />
      </QueryClientProvider>,
    );

    expect(pinCode()).toHaveValue('');
  });

  test('everything is locked while it is disabled', () => {
    show({ initial: { pinCode: '110001' }, disabled: true });

    for (const input of screen.getAllByRole('textbox')) expect(input).toBeDisabled();
  });
});
