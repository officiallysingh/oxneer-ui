import { useState } from 'react';
import { listAuctioneerCandidates, type Auctioneer } from '@oxneer/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  newQueryClient,
  prepareJsdomForMenus,
  refused,
  renderOnPage,
} from '../../../../testing/auction-testing';
import { AuctioneersPicker } from '../AuctioneersPicker';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  listAuctioneerCandidates: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));
let signedInAs = 'kiran.shah';
jest.mock('@/hooks/useSession', () => ({
  useSession: () => ({ user: { username: signedInAs } }),
}));
// The picture is read from the API: these people have none, the initials are shown.
jest.mock('@/components/common/files/Picture', () => ({
  Picture: ({ fallback }: { fallback: React.ReactNode }) => fallback,
}));

const readCandidates = jest.mocked(listAuctioneerCandidates);

const person = (username: string, firstName: string, lastName: string): Auctioneer => ({
  username,
  firstName,
  lastName,
  emailId: `${username}@example.com`,
  profilePictureUrl: null,
  enabled: true,
  deleted: false,
});
const KIRAN = person('kiran.shah', 'Kiran', 'Shah');
const MEERA = person('meera.nair', 'Meera', 'Nair');
const ASHA = person('asha.rao', 'Asha', 'Rao');
const EVERYONE = [MEERA, KIRAN, ASHA];

/** The backend's search: every phrase must be found in the username or the name. */
function answerCandidatesFrom(people: Auctioneer[]) {
  readCandidates.mockImplementation(async (_api, phrases = []) =>
    people.filter((candidate) =>
      phrases.every((phrase) =>
        `${candidate.username} ${candidate.firstName} ${candidate.lastName}`
          .toLowerCase()
          .includes(phrase.toLowerCase()),
      ),
    ),
  );
}

function PickerOnForm({
  named,
  isNew,
  error,
  onNamed,
}: {
  named: Auctioneer[];
  isNew: boolean;
  error?: string;
  onNamed: (auctioneers: Auctioneer[]) => void;
}) {
  const [auctioneers, setAuctioneers] = useState(named);
  return (
    <AuctioneersPicker
      auctioneers={auctioneers}
      isNew={isNew}
      error={error}
      onChange={(next) => {
        setAuctioneers(next);
        onNamed(next);
      }}
    />
  );
}

function showPicker({
  named = [],
  isNew = false,
  error,
}: { named?: Auctioneer[]; isNew?: boolean; error?: string } = {}) {
  const onNamed = jest.fn();
  renderOnPage(
    newQueryClient(),
    <PickerOnForm named={named} isNew={isNew} error={error} onNamed={onNamed} />,
  );
  return { onNamed, user: userEvent.setup() };
}

const namedPeople = () =>
  within(screen.getByRole('list', { name: 'Auctioneers of this auction' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);
const search = () => screen.getByRole('combobox', { name: 'Auctioneers' });

beforeAll(prepareJsdomForMenus);
beforeEach(() => {
  signedInAs = 'kiran.shah';
  readCandidates.mockReset();
  answerCandidatesFrom(EVERYONE);
});

describe('the auctioneers of a new auction', () => {
  test('the signed-in user is named to begin with, when they can be named', async () => {
    const { onNamed } = showPicker({ isNew: true });

    await waitFor(() => expect(onNamed).toHaveBeenCalledWith([KIRAN]));
    expect(namedPeople()).toEqual([expect.stringContaining('Kiran Shah')]);
    expect(readCandidates).toHaveBeenCalledWith(expect.anything(), ['kiran.shah']);
  });

  test('someone who cannot be named (the superadmin) starts with nobody', async () => {
    signedInAs = 'superadmin';

    const { onNamed } = showPicker({ isNew: true });

    await waitFor(() => expect(readCandidates).toHaveBeenCalled());
    expect(onNamed).not.toHaveBeenCalled();
    expect(screen.queryByRole('list', { name: 'Auctioneers of this auction' })).toBeNull();
  });

  test('only the user of exactly that username: not a colleague whose name holds it', async () => {
    signedInAs = 'kiran';

    const { onNamed } = showPicker({ isNew: true });

    await waitFor(() => expect(readCandidates).toHaveBeenCalled());
    expect(onNamed).not.toHaveBeenCalled();
  });

  test('whoever removes themselves stays removed', async () => {
    const { onNamed, user } = showPicker({ isNew: true });
    await waitFor(() => expect(onNamed).toHaveBeenCalledWith([KIRAN]));

    await user.click(screen.getByRole('button', { name: 'Remove Kiran Shah (kiran.shah)' }));

    expect(onNamed).toHaveBeenLastCalledWith([]);
    expect(screen.queryByRole('list', { name: 'Auctioneers of this auction' })).toBeNull();
  });
});

describe('the auctioneers of a saved auction', () => {
  test('nobody is preselected: the list is what the auction names', async () => {
    const { onNamed } = showPicker({ named: [MEERA] });

    expect(namedPeople()).toEqual([expect.stringContaining('Meera Nair')]);
    expect(readCandidates).not.toHaveBeenCalled();
    expect(onNamed).not.toHaveBeenCalled();
  });

  test('each is shown by name, username and email', () => {
    showPicker({ named: [MEERA] });

    expect(namedPeople()[0]).toContain('meera.nair · meera.nair@example.com');
  });

  test('one deleted and one disabled since are marked: neither is emailed', () => {
    showPicker({
      named: [KIRAN, { ...MEERA, enabled: false }, { ...ASHA, deleted: true }],
    });

    const [kiran, meera, asha] = namedPeople();
    expect(kiran).not.toContain('no longer emailed');
    expect(meera).toContain('disabled, no longer emailed');
    expect(asha).toContain('deleted, no longer emailed');
  });

  test('the backend’s refusal is said under the field, which is marked', () => {
    showPicker({
      named: [KIRAN],
      error: "User asha.rao is disabled and can't be named as an auctioneer",
    });

    expect(
      screen.getByText("User asha.rao is disabled and can't be named as an auctioneer"),
    ).toBeInTheDocument();
    expect(search()).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('searching for someone to name', () => {
  test('opening the field lists who can be named, by name, and marks who is named', async () => {
    const { user } = showPicker({ named: [KIRAN] });

    await user.click(search());

    const options = await screen.findAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      expect.stringContaining('Asha Rao'),
      expect.stringContaining('Kiran Shah'),
      expect.stringContaining('Meera Nair'),
    ]);
    expect(options[1]).toHaveAttribute('aria-selected', 'true');
    expect(options[1]).toHaveTextContent('Named');
    expect(readCandidates).toHaveBeenCalledWith(expect.anything(), []);
  });

  test('what is typed is sent as phrases, a word each', async () => {
    const { user } = showPicker({ named: [KIRAN] });

    await user.type(search(), 'meera nair');

    await waitFor(() =>
      expect(readCandidates).toHaveBeenCalledWith(expect.anything(), ['meera', 'nair']),
    );
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1));
  });

  test('a click names the person; the list sent is the whole one', async () => {
    const { onNamed, user } = showPicker({ named: [KIRAN] });

    await user.click(search());
    await user.click(await screen.findByRole('option', { name: /Meera Nair/ }));

    expect(onNamed).toHaveBeenLastCalledWith([KIRAN, MEERA]);
    expect(namedPeople()).toHaveLength(2);
  });

  test('the keyboard does the same: arrow to the person, Enter names them', async () => {
    const { onNamed, user } = showPicker({ named: [KIRAN] });

    await user.click(search());
    await screen.findAllByRole('option');
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');

    expect(onNamed).toHaveBeenLastCalledWith([KIRAN, MEERA]);
  });

  test('someone named already is not named twice', async () => {
    const { onNamed, user } = showPicker({ named: [KIRAN] });

    await user.click(search());
    await user.click(await screen.findByRole('option', { name: /Kiran Shah/ }));

    expect(onNamed).not.toHaveBeenCalled();
  });

  test('nobody matches: said, with who can be named', async () => {
    const { user } = showPicker({ named: [KIRAN] });

    await user.type(search(), 'zzz');

    expect(await screen.findByText(/Nobody who can be named matches “zzz”/)).toBeInTheDocument();
  });

  test('the search failed: said in the list, with a way to read again', async () => {
    readCandidates.mockRejectedValue(refused(500, 'internal-server-error', 'Something broke'));
    const { user } = showPicker({ named: [KIRAN] });

    await user.click(search());
    expect(
      await screen.findByText('The users who can be named could not be read.'),
    ).toBeInTheDocument();

    answerCandidatesFrom(EVERYONE);
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findAllByRole('option')).toHaveLength(3);
  });

  test('ten are named: the search is closed until one is removed', () => {
    const ten = Array.from({ length: 10 }, (_, index) =>
      person(`user${index}`, 'User', `${index}`),
    );

    showPicker({ named: ten });

    expect(search()).toBeDisabled();
  });
});
