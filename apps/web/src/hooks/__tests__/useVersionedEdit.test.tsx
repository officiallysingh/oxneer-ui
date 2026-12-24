import { problemOfAnswer, type Versioned, type Written } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { toast } from '@oxneer/ui';
import { QueryClientProvider, queryOptions, type QueryClient } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { z } from 'zod';

import type { ProblemRoutes } from '@/lib/problem-routing';
import { createQueryClient } from '@/lib/query-client';

import { changedFields, useVersionedEdit } from '../useVersionedEdit';

interface Person {
  firstName: string;
  lastName: string;
}

const personSchema = z.object({
  firstName: z.string().min(1, 'Enter a first name'),
  lastName: z.string(),
});

const PERSON_KEY = ['people', 'detail', 'p1'] as const;

/** Stands in for the backend: one person, with a version every change counts up. */
class Backend {
  person: Person = { firstName: 'Asha', lastName: 'Rao' };
  version = 1;
  readonly saves: { change: Partial<Person>; ifMatch: string }[] = [];
  /** When set, the next save is refused with it. */
  refusal: Error | null = null;
  private heldReads: Promise<void> | null = null;

  get etag(): string {
    return `"${this.version}"`;
  }

  read = async (): Promise<Versioned<Person>> => {
    await this.heldReads;
    return { data: { ...this.person }, etag: this.etag };
  };

  /** Makes every read wait, as a slow network does, until the function it answers is called. */
  holdReads(): () => void {
    let release: () => void = () => undefined;
    this.heldReads = new Promise((resolve) => (release = resolve));
    return () => {
      this.heldReads = null;
      release();
    };
  }

  save = (change: Partial<Person>, ifMatch: string): Promise<Written> => {
    this.saves.push({ change, ifMatch });
    if (this.refusal) return Promise.reject(this.refusal);
    if (ifMatch !== this.etag) return Promise.reject(recordedProblem('176-user-patch-stale.json'));
    this.change(change);
    return Promise.resolve({ etag: this.etag });
  };

  /** A change, by this form or by someone else. */
  change(change: Partial<Person>): void {
    this.person = { ...this.person, ...change };
    this.version += 1;
  }
}

function recordedProblem(file: string) {
  const answer = recordedAnswer(file);
  return problemOfAnswer(answer.status, answer.body);
}

function appRoutes(): jest.Mocked<ProblemRoutes> {
  return {
    sessionEnded: jest.fn(),
    notSignedIn: jest.fn(),
    passwordChangeRequired: jest.fn(),
    accessDenied: jest.fn(),
    changedAtTheSameMoment: jest.fn(),
  };
}

let backend: Backend;
let client: QueryClient;
let routes: jest.Mocked<ProblemRoutes>;
let saidError: jest.SpyInstance;
let saidSuccess: jest.SpyInstance;

beforeEach(() => {
  backend = new Backend();
  routes = appRoutes();
  client = createQueryClient(() => routes);
  saidError = jest.spyOn(toast, 'error').mockImplementation(() => '');
  saidSuccess = jest.spyOn(toast, 'success').mockImplementation(() => '');
});

afterEach(() => {
  client.clear();
  jest.restoreAllMocks();
});

const latest = () => queryOptions({ queryKey: PERSON_KEY, queryFn: () => backend.read() });

/** A rule that depends on what is saved: a last name that is there cannot be taken away. */
const personRulesFor = (held: Person) =>
  personSchema.refine((person) => held.lastName === '' || person.lastName !== '', {
    path: ['lastName'],
    message: 'A last name can be changed but not removed',
  });

/** Opens the form as the edit page does: the record is read first, then the form is filled from it. */
async function openForm(
  schema: Parameters<
    typeof useVersionedEdit<Person, Person, typeof PERSON_KEY>
  >[0]['schema'] = personSchema,
) {
  const opened = await client.fetchQuery(latest());
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(
    () =>
      useVersionedEdit({
        opened,
        latest: latest(),
        toValues: (person: Person) => ({ ...person }),
        schema,
        save: (values, changed, ifMatch) => {
          const change = Object.fromEntries(changed.map((name) => [name, values[name]]));
          return backend.save(change, ifMatch);
        },
        invalidates: ['people'],
        saved: 'Person saved',
      }),
    { wrapper },
  );
  return result;
}

type Form = Awaited<ReturnType<typeof openForm>>;

/**
 * Lets what was started go through. TanStack Query tells its observers on the next timer tick,
 * so the hook has its new state only after one.
 */
function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function type(form: Form, name: keyof Person, value: string): void {
  act(() => form.current.form.setValue(name, value, { shouldDirty: true }));
}

async function submit(form: Form): Promise<void> {
  await act(async () => {
    await form.current.submit();
    await settle();
  });
}

/** The background read: what polling or the tab getting the focus does. */
async function refetch(): Promise<void> {
  await act(async () => {
    await client.refetchQueries({ queryKey: PERSON_KEY });
    await settle();
  });
}

describe('the version the form holds', () => {
  test('is the one the record was opened with', async () => {
    const form = await openForm();
    type(form, 'firstName', 'Anika');

    await submit(form);

    expect(backend.saves).toEqual([{ change: { firstName: 'Anika' }, ifMatch: '"1"' }]);
  });

  test('advances by the form’s own save', async () => {
    const form = await openForm();
    type(form, 'firstName', 'Anika');
    await submit(form);

    type(form, 'lastName', 'Iyer');
    await submit(form);

    expect(backend.saves[1]).toEqual({ change: { lastName: 'Iyer' }, ifMatch: '"2"' });
    expect(form.current.conflict).toBe(false);
  });

  test('does not advance by a background read: the save of a stale form is refused', async () => {
    const form = await openForm();
    backend.change({ lastName: 'Changed by someone else' });
    await refetch();

    type(form, 'firstName', 'Anika');
    await submit(form);

    expect(backend.saves[0]?.ifMatch).toBe('"1"');
    expect(backend.person).toEqual({ firstName: 'Asha', lastName: 'Changed by someone else' });
    expect(form.current.conflict).toBe(true);
  });

  test('a background read does not refill the form either', async () => {
    const form = await openForm();
    type(form, 'firstName', 'Anika');
    backend.change({ firstName: 'Someone else’s', lastName: 'Changed' });

    await refetch();

    expect(form.current.form.getValues()).toEqual({ firstName: 'Anika', lastName: 'Rao' });
  });

  test('advances by a reload, which fills the form from the record', async () => {
    const form = await openForm();
    // The read begun when the form opened is still on its way, with the record as it was.
    backend.change({ lastName: 'Changed by someone else' });
    type(form, 'firstName', 'Anika');

    await act(() => form.current.reload());

    expect(form.current.form.getValues()).toEqual({
      firstName: 'Asha',
      lastName: 'Changed by someone else',
    });
    expect(form.current.isDirty).toBe(false);

    type(form, 'firstName', 'Anika');
    await submit(form);

    expect(backend.saves).toEqual([{ change: { firstName: 'Anika' }, ifMatch: '"2"' }]);
  });
});

describe('a change by someone else', () => {
  test('is told once a background read shows it', async () => {
    const form = await openForm();
    expect(form.current.changedElsewhere).toBe(false);

    backend.change({ lastName: 'Changed by someone else' });
    await refetch();

    expect(form.current.changedElsewhere).toBe(true);
  });

  test('is not what the form’s own save looks like while the next read is on its way', async () => {
    const form = await openForm();
    await refetch();
    type(form, 'firstName', 'Anika');
    const releaseReads = backend.holdReads();

    await submit(form);

    // The cache still shows the version this save replaced.
    expect(client.getQueryData(PERSON_KEY)).toMatchObject({ etag: '"1"' });
    expect(form.current.changedElsewhere).toBe(false);

    await act(async () => {
      releaseReads();
      await settle();
    });

    expect(client.getQueryData(PERSON_KEY)).toMatchObject({ etag: '"2"' });
    expect(form.current.changedElsewhere).toBe(false);
  });

  test('is told again when it comes after the form’s own save', async () => {
    const form = await openForm();
    type(form, 'firstName', 'Anika');
    await submit(form);

    backend.change({ lastName: 'Changed by someone else' });
    await refetch();

    expect(form.current.changedElsewhere).toBe(true);
  });

  test('is no longer told after a reload', async () => {
    const form = await openForm();
    backend.change({ lastName: 'Changed by someone else' });
    await refetch();

    await act(() => form.current.reload());

    expect(form.current.changedElsewhere).toBe(false);
  });
});

describe('a refused save', () => {
  test('opens the conflict; reloading and keeping what was typed saves it over the newer record', async () => {
    const form = await openForm();
    backend.change({ lastName: 'Changed by someone else' });
    type(form, 'firstName', 'Anika');
    await submit(form);
    expect(form.current.conflict).toBe(true);

    await act(() => form.current.reloadKeepingTyped());

    expect(form.current.conflict).toBe(false);
    expect(form.current.form.getValues()).toEqual({
      firstName: 'Anika',
      lastName: 'Changed by someone else',
    });
    expect(form.current.isDirty).toBe(true);

    await submit(form);

    expect(backend.saves[1]).toEqual({ change: { firstName: 'Anika' }, ifMatch: '"2"' });
    expect(backend.person).toEqual({ firstName: 'Anika', lastName: 'Changed by someone else' });
  });

  test('discarding mine takes the newer record as it is', async () => {
    const form = await openForm();
    backend.change({ lastName: 'Changed by someone else' });
    type(form, 'firstName', 'Anika');
    await submit(form);

    await act(() => form.current.reload());

    expect(form.current.conflict).toBe(false);
    expect(form.current.form.getValues().firstName).toBe('Asha');
  });

  test('shows the backend’s violations at their fields, without a message on top', async () => {
    const form = await openForm();
    backend.refusal = recordedProblem('178-user-patch-invalid.json');
    type(form, 'lastName', 'Rao 2');

    await submit(form);

    expect(form.current.form.getFieldState('lastName').error?.message).toContain('must match');
    // The recorded answer also names `mobileNo`, which this form does not hold.
    expect(saidError).toHaveBeenCalledWith('Request validation failed');
    expect(form.current.conflict).toBe(false);
  });

  test('says the backend’s sentence for any other problem', async () => {
    const form = await openForm();
    backend.refusal = problemOfAnswer(409, {
      code: 'conflict',
      title: 'Conflict',
      detail: 'This email is already in use',
    });
    type(form, 'firstName', 'Anika');

    await submit(form);

    expect(saidError).toHaveBeenCalledWith('This email is already in use');
  });

  test('says nothing itself about a problem the app routes', async () => {
    const form = await openForm();
    backend.refusal = recordedProblem('182-forbidden-users.json');
    type(form, 'firstName', 'Anika');

    await submit(form);

    expect(routes.accessDenied).toHaveBeenCalledTimes(1);
    expect(saidError).not.toHaveBeenCalled();
  });
});

describe('the form', () => {
  test('says its own sentence after a save, and is clean again', async () => {
    const form = await openForm();
    type(form, 'firstName', 'Anika');
    expect(form.current.isDirty).toBe(true);

    await submit(form);

    expect(saidSuccess).toHaveBeenCalledWith('Person saved');
    expect(form.current.isDirty).toBe(false);
  });

  test('reads the lists again that show the record', async () => {
    const form = await openForm();
    const readList = jest.fn(() => Promise.resolve([]));
    await client.fetchQuery({ queryKey: ['people', 'list'], queryFn: readList });
    type(form, 'firstName', 'Anika');

    await submit(form);

    expect(client.getQueryState(['people', 'list'])?.isInvalidated).toBe(true);
  });

  test('does not send what the schema refuses', async () => {
    const form = await openForm();
    type(form, 'firstName', '');

    await submit(form);

    expect(backend.saves).toEqual([]);
    expect(form.current.form.getFieldState('firstName').error?.message).toBe('Enter a first name');
  });

  test('checks a rule that depends on what is saved against the held version, also after a save', async () => {
    backend.person = { firstName: 'Asha', lastName: '' };
    const form = await openForm(personRulesFor);

    // Nothing is saved as the last name yet, so it may stay empty.
    type(form, 'firstName', 'Anika');
    await submit(form);
    expect(backend.saves).toHaveLength(1);

    type(form, 'lastName', 'Rao');
    await submit(form);
    expect(backend.saves).toHaveLength(2);

    // Now one is saved, and the form holds it.
    type(form, 'lastName', '');
    await submit(form);

    expect(backend.saves).toHaveLength(2);
    expect(form.current.form.getFieldState('lastName').error?.message).toBe(
      'A last name can be changed but not removed',
    );
  });

  test('does not send a form in which nothing changed', async () => {
    const form = await openForm();

    await submit(form);

    expect(backend.saves).toEqual([]);
  });

  describe('an action of the form beside its save, which changes the record too', () => {
    /** As a password reset does: the record has a new version afterwards. */
    const actOnTheRecord = () => {
      backend.change({});
      return Promise.resolve(true);
    };

    test('takes the record’s new version and keeps what is typed, so the next save is no conflict', async () => {
      const form = await openForm();
      type(form, 'lastName', 'Typed');

      await act(() => form.current.actBeside(actOnTheRecord));
      await act(settle);

      expect(form.current.form.getValues()).toEqual({ firstName: 'Asha', lastName: 'Typed' });
      expect(form.current.changedElsewhere).toBe(false);
      await submit(form);
      expect(backend.saves).toEqual([{ change: { lastName: 'Typed' }, ifMatch: '"2"' }]);
      expect(form.current.conflict).toBe(false);
    });

    test('does not save until the new version is taken', async () => {
      const form = await openForm();
      type(form, 'lastName', 'Typed');
      let finish: (worked: boolean) => void = () => undefined;
      const slowAction = () =>
        new Promise<boolean>((resolve) => {
          finish = (worked) => {
            backend.change({});
            resolve(worked);
          };
        });

      let acting: Promise<void> = Promise.resolve();
      act(() => {
        acting = form.current.actBeside(slowAction);
      });
      expect(form.current.isActingBeside).toBe(true);
      await submit(form);
      expect(backend.saves).toEqual([]);

      await act(async () => {
        finish(true);
        await acting;
      });
      await act(settle);
      expect(form.current.isActingBeside).toBe(false);
      await submit(form);
      expect(backend.saves).toEqual([{ change: { lastName: 'Typed' }, ifMatch: '"2"' }]);
    });

    test('reads nothing after an action that did not work, and lets the form save again', async () => {
      const form = await openForm();
      type(form, 'lastName', 'Typed');
      const reads = jest.spyOn(backend, 'read');

      await act(() => form.current.actBeside(() => Promise.resolve(false)));

      expect(reads).not.toHaveBeenCalled();
      expect(form.current.isActingBeside).toBe(false);
      await submit(form);
      expect(backend.saves).toEqual([{ change: { lastName: 'Typed' }, ifMatch: '"1"' }]);
    });
  });

  test('discard goes back to the held version without reading', async () => {
    const form = await openForm();
    backend.change({ lastName: 'Changed by someone else' });
    type(form, 'firstName', 'Anika');

    act(() => form.current.discard());

    expect(form.current.form.getValues()).toEqual({ firstName: 'Asha', lastName: 'Rao' });
    expect(form.current.isDirty).toBe(false);
  });
});

describe('changedFields', () => {
  test('names the fields whose value differs, lists and objects compared by content', () => {
    const held = { name: 'Asha', roles: ['a', 'b'], flags: { enabled: true } };
    const values = { name: 'Asha', roles: ['a'], flags: { enabled: true } };

    expect(changedFields(values, held)).toEqual(['roles']);
  });
});
