import type { Auctioneer } from '@oxneer/api';

import {
  MAX_AUCTIONEERS,
  auctioneerLabel,
  auctioneersOf,
  auctioneersProblem,
  candidatePhrasesOf,
  candidatesToShow,
  notEmailedBecause,
  usernamesOf,
} from '../auctioneers';

const person = (username: string, more: Partial<Auctioneer> = {}): Auctioneer => ({
  username,
  firstName: 'Kiran',
  lastName: 'Shah',
  emailId: `${username}@example.com`,
  enabled: true,
  deleted: false,
  ...more,
});

describe('how an auctioneer is named', () => {
  test('by name and username', () => {
    expect(auctioneerLabel(person('kiran.shah'))).toBe('Kiran Shah (kiran.shah)');
  });

  test('an account without a name: the username alone, once', () => {
    expect(auctioneerLabel(person('kiran.shah', { firstName: '', lastName: '' }))).toBe(
      'kiran.shah',
    );
  });
});

describe('who of the named gets no email', () => {
  test('an enabled account that exists does', () => {
    expect(notEmailedBecause(person('kiran.shah'))).toBeNull();
  });

  test('a disabled account', () => {
    expect(notEmailedBecause(person('meera.nair', { enabled: false }))).toBe(
      'disabled, no longer emailed',
    );
  });

  test('a deleted account, whatever else it says', () => {
    expect(notEmailedBecause(person('asha.rao', { deleted: true, enabled: false }))).toBe(
      'deleted, no longer emailed',
    );
  });
});

describe('the people an auction names', () => {
  test('are its accounts as read now', () => {
    const named = [person('kiran.shah'), person('meera.nair', { enabled: false })];

    const auction = { auctioneers: named } as Parameters<typeof auctioneersOf>[0];

    expect(auctioneersOf(auction)).toEqual(named);
  });

  test('a caller who may read none of them gets the usernames, shown as they are', () => {
    const auction = {
      auctioneers: null,
      settings: { auctioneers: ['kiran.shah'] },
    } as unknown as Parameters<typeof auctioneersOf>[0];

    expect(auctioneersOf(auction)).toEqual([
      {
        username: 'kiran.shah',
        firstName: '',
        lastName: '',
        emailId: '',
        enabled: true,
        deleted: false,
      },
    ]);
  });

  test('are sent by username, sorted as the backend keeps them', () => {
    expect(usernamesOf([person('meera.nair'), person('asha.rao')])).toEqual([
      'asha.rao',
      'meera.nair',
    ]);
  });
});

describe('what is typed into the search', () => {
  test('nothing typed: no phrase, everyone who can be named', () => {
    expect(candidatePhrasesOf('   ')).toEqual([]);
  });

  test('every word is a phrase of its own: the backend finds no phrase of two words', () => {
    expect(candidatePhrasesOf('  kiran   shah ')).toEqual(['kiran', 'shah']);
  });

  test('at most five phrases of at most a hundred characters', () => {
    const phrases = candidatePhrasesOf(`a b c d e f ${'x'.repeat(120)}`);

    expect(phrases).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(candidatePhrasesOf('y'.repeat(120))[0]).toHaveLength(100);
  });
});

describe('the candidates the search lists', () => {
  test('by name, whatever order the backend answered them in', () => {
    const { shown } = candidatesToShow([
      person('z.user', { firstName: 'Meera', lastName: 'Nair' }),
      person('a.user', { firstName: 'Asha', lastName: 'Rao' }),
    ]);

    expect(shown.map((candidate) => candidate.username)).toEqual(['a.user', 'z.user']);
  });

  test('the first twenty, with how many there are', () => {
    const many = Array.from({ length: 45 }, (_, index) => person(`user${index}`));

    const { shown, total } = candidatesToShow(many);

    expect(shown).toHaveLength(20);
    expect(total).toBe(45);
  });
});

describe('whether the named people can be saved', () => {
  test('nobody named: at least one is needed', () => {
    expect(auctioneersProblem([])).toMatch(/Name at least one auctioneer/);
  });

  test('one to ten can', () => {
    const ten = Array.from({ length: MAX_AUCTIONEERS }, (_, index) => person(`user${index}`));

    expect(auctioneersProblem([person('kiran.shah')])).toBeNull();
    expect(auctioneersProblem(ten)).toBeNull();
  });

  test('eleven cannot', () => {
    const eleven = Array.from({ length: 11 }, (_, index) => person(`user${index}`));

    expect(auctioneersProblem(eleven)).toBe('An auction names at most 10 auctioneers.');
  });

  test('someone deleted since may stay while the list is left as it is: it is not sent', () => {
    const saved = [person('kiran.shah'), person('asha.rao', { deleted: true })];

    expect(auctioneersProblem([...saved].reverse(), saved)).toBeNull();
  });

  test('a changed list is sent whole, so someone deleted or disabled has to go first', () => {
    const saved = [person('kiran.shah'), person('asha.rao', { deleted: true })];
    const withOneMore = [...saved, person('meera.nair')];

    expect(auctioneersProblem(withOneMore, saved)).toBe(
      "Remove Kiran Shah (asha.rao): the account was deleted and can't be named.",
    );
    expect(
      auctioneersProblem([person('kiran.shah'), person('meera.nair', { enabled: false })], saved),
    ).toBe("Remove Kiran Shah (meera.nair): the account is disabled and can't be named.");
  });
});
