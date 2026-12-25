import { addOwnBankAccount, changeOwnBankAccount, listBanks } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import type { QueryClient } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PictureNotShrinkableError, readAsDataUrl, shrinkImage } from '@/lib/files/shrink-image';

import { BankAccountDialog } from '../BankAccountDialog';
import {
  BANKS,
  CHEQUE_DATA_URL,
  chequePhoto,
  CURRENT,
  HDFC,
  ICICI,
  newQueryClient,
  prepareJsdomForMenus,
  refused,
  renderOnPage,
  SAVINGS,
} from '../testing/bank-testing';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  addOwnBankAccount: jest.fn(),
  changeOwnBankAccount: jest.fn(),
  listBanks: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {}, API_URL: 'http://api.test' }));
// jsdom reads no pictures: the shrinking has its own tests.
jest.mock('@/lib/files/shrink-image', () => ({
  ...jest.requireActual('@/lib/files/shrink-image'),
  shrinkImage: jest.fn(),
  readAsDataUrl: jest.fn(),
}));

const readBanks = jest.mocked(listBanks);
const add = jest.mocked(addOwnBankAccount);
const change = jest.mocked(changeOwnBankAccount);
const shrink = jest.mocked(shrinkImage);
const asDataUrl = jest.mocked(readAsDataUrl);

const onClose = jest.fn();
const onSaved = jest.fn();
let client: QueryClient;

beforeAll(prepareJsdomForMenus);

beforeEach(() => {
  client = newQueryClient();
  readBanks.mockResolvedValue(BANKS);
  add.mockResolvedValue({ id: 'account-new', etag: null });
  change.mockResolvedValue(undefined);
  shrink.mockImplementation(async (file) => file);
  asDataUrl.mockResolvedValue(CHEQUE_DATA_URL);
  jest.spyOn(toast, 'success').mockImplementation(() => '');
  jest.spyOn(toast, 'error').mockImplementation(() => '');
});

afterEach(() => {
  client.clear();
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

function openToAdd(currentPrimary = SAVINGS) {
  renderOnPage(
    client,
    <BankAccountDialog
      account={null}
      currentPrimary={currentPrimary}
      onClose={onClose}
      onSaved={onSaved}
    />,
  );
}

function openToEdit(account = CURRENT) {
  renderOnPage(
    client,
    <BankAccountDialog
      account={account}
      currentPrimary={SAVINGS}
      onClose={onClose}
      onSaved={onSaved}
    />,
  );
}

const ifscField = () => screen.getByRole('textbox', { name: /IFSC code/ });
const chequeInput = () => screen.getByLabelText('Cheque image file');
const save = (name = 'Save account') => userEvent.click(screen.getByRole('button', { name }));

/** Waits for the banks, then types the code and the number twice. */
async function typeAccount(ifsc = 'icic0000733', accountNo = '601002007788') {
  await waitFor(() => expect(readBanks).toHaveBeenCalled());
  await waitFor(() => expect(client.isFetching()).toBe(0));
  await userEvent.type(ifscField(), ifsc);
  await userEvent.type(screen.getByLabelText(/^Account number/), accountNo);
  await userEvent.type(screen.getByLabelText(/Re-enter account number/), accountNo);
}

describe('adding an account', () => {
  test('the IFSC code names the bank', async () => {
    openToAdd();
    await typeAccount();

    expect(ifscField()).toHaveValue('ICIC0000733');
    expect(screen.getByText('ICICI Bank')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /Bank/ })).not.toBeInTheDocument();
  });

  test('it cannot be saved without the image of a cancelled cheque', async () => {
    openToAdd();
    await typeAccount();

    await save();

    const refusal = await screen.findByText('Add an image of a cancelled cheque of this account');
    expect(add).not.toHaveBeenCalled();
    // Told at the button a person uses, and the cursor is put there.
    const chooseImage = screen.getByRole('button', { name: 'Cancelled cheque Choose image' });
    expect(chooseImage).toHaveAccessibleDescription(expect.stringContaining(refusal.textContent));
    await waitFor(() => expect(chooseImage).toHaveFocus());
  });

  test('it is saved with the image and with "primary" said', async () => {
    openToAdd();
    await typeAccount();
    await userEvent.upload(chequeInput(), chequePhoto());
    expect(await screen.findByRole('img', { name: 'The chosen cheque image' })).toHaveAttribute(
      'src',
      CHEQUE_DATA_URL,
    );

    await save();

    await waitFor(() =>
      expect(add).toHaveBeenCalledWith(expect.anything(), {
        bank: ICICI.id,
        ifscCode: 'ICIC0000733',
        accountNo: '601002007788',
        cancelCheck: CHEQUE_DATA_URL,
        primary: false,
      }),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onSaved).toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith('Bank account added');
  });

  test('a photo is made to fit the 300 KB the backend takes', async () => {
    openToAdd();
    const photo = chequePhoto();

    await userEvent.upload(chequeInput(), photo);

    await waitFor(() => expect(shrink).toHaveBeenCalledWith(photo, 300 * 1024));
  });

  test('an image that cannot be made small enough is refused here', async () => {
    shrink.mockRejectedValue(
      new PictureNotShrinkableError(
        'This picture could not be made small enough. Choose another one.',
      ),
    );
    openToAdd();
    await typeAccount();

    await userEvent.upload(chequeInput(), chequePhoto());
    expect(
      await screen.findByText('This picture could not be made small enough. Choose another one.'),
    ).toBeInTheDocument();
    await save();

    expect(add).not.toHaveBeenCalled();
  });

  test('the second account can be made the primary one', async () => {
    openToAdd();
    await typeAccount();
    await userEvent.upload(chequeInput(), chequePhoto());
    await screen.findByRole('img', { name: 'The chosen cheque image' });

    await userEvent.click(screen.getByRole('switch', { name: 'Set as primary account' }));
    await save();

    await waitFor(() =>
      expect(add).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ primary: true }),
      ),
    );
  });

  test('the two account numbers must be the same', async () => {
    openToAdd();
    await typeAccount();
    await userEvent.type(screen.getByLabelText(/Re-enter account number/), '9');

    await save();

    expect(await screen.findByText('The two account numbers are not the same')).toBeInTheDocument();
    expect(add).not.toHaveBeenCalled();
  });

  test('a code of no listed bank asks for the bank', async () => {
    openToAdd();
    await typeAccount('zzzz0123456');

    await save();
    expect(await screen.findByText('Choose the bank of this IFSC code')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('combobox', { name: /Bank/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'HDFC Bank' }));
    await userEvent.upload(chequeInput(), chequePhoto());
    await screen.findByRole('img', { name: 'The chosen cheque image' });
    await save();

    await waitFor(() =>
      expect(add).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ bank: HDFC.id, ifscCode: 'ZZZZ0123456' }),
      ),
    );
  });

  test('says when the banks did not load, and reads them again', async () => {
    readBanks.mockRejectedValueOnce(refused(500, 'internal-server-error', 'Something broke'));
    openToAdd();
    await typeAccount();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The list of banks could not be loaded.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('combobox', { name: /Bank/ })).toBeInTheDocument();
  });

  test('an account number the person has saved already is said at the number', async () => {
    add.mockRejectedValue(refused(409, 'conflict', 'The request conflicts with existing data'));
    openToAdd();
    await typeAccount();
    await userEvent.upload(chequeInput(), chequePhoto());
    await screen.findByRole('img', { name: 'The chosen cheque image' });

    await save();

    expect(
      await screen.findByText('You have saved this account number already'),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  test('what the backend refuses of the image is said at the image, in its sentence', async () => {
    const sentence =
      'The image of the cancelled cheque must be a JPEG, PNG or WebP image of at most 300 KB';
    add.mockRejectedValue(
      refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
        { code: '400', message: sentence, details: 'Invalid value for property cancelCheck' },
      ]),
    );
    openToAdd();
    await typeAccount();
    await userEvent.upload(chequeInput(), chequePhoto());
    await screen.findByRole('img', { name: 'The chosen cheque image' });

    await save();

    expect(await screen.findByText(sentence)).toBeInTheDocument();
  });
});

describe('editing an account', () => {
  test('shows the saved image and the last digits; nothing changed is nothing to save', async () => {
    openToEdit();

    expect(await screen.findByRole('img', { name: 'The saved cheque image' })).toHaveAttribute(
      'src',
      `http://api.test${CURRENT.cancelCheckUrl}`,
    );
    expect(screen.getByText('•••• 7788')).toBeInTheDocument();
    expect(ifscField()).toHaveValue('ICIC0000733');
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  });

  test('sends only what changed: the primary mark', async () => {
    openToEdit();

    await userEvent.click(screen.getByRole('switch', { name: 'Set as primary account' }));
    await save('Save changes');

    await waitFor(() =>
      expect(change).toHaveBeenCalledWith(expect.anything(), CURRENT.id, { primary: true }),
    );
    expect(toast.success).toHaveBeenCalledWith('Bank account updated');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  test('a new image replaces the saved one, and only it is sent', async () => {
    openToEdit();

    await userEvent.upload(chequeInput(), chequePhoto());
    await screen.findByRole('img', { name: 'The chosen cheque image' });
    await save('Save changes');

    await waitFor(() =>
      expect(change).toHaveBeenCalledWith(expect.anything(), CURRENT.id, {
        cancelCheck: CHEQUE_DATA_URL,
      }),
    );
  });

  test('the number is typed twice when it is replaced', async () => {
    openToEdit();

    await userEvent.click(screen.getByRole('button', { name: 'Change' }));
    await userEvent.type(screen.getByLabelText(/^Account number/), '701002009911');
    await userEvent.type(screen.getByLabelText(/Re-enter account number/), '701002009911');
    await save('Save changes');

    await waitFor(() =>
      expect(change).toHaveBeenCalledWith(expect.anything(), CURRENT.id, {
        accountNo: '701002009911',
      }),
    );
  });

  test('the primary account cannot be unmarked here', async () => {
    openToEdit(SAVINGS);

    expect(await screen.findByRole('switch', { name: 'Set as primary account' })).toBeDisabled();
  });
});
