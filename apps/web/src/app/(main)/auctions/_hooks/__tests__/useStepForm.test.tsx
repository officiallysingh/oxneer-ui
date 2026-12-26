/** What is read for a form step, and for whom. The calls are mocked; the journeys read the backend. */
import type { ReactNode } from 'react';
import {
  getDefinitionRevision,
  getOwnStepForm,
  type DefinitionRevision,
  type OwnParticipant,
} from '@oxneer/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';

import { checklistOf, entryOf } from '../../_lib/step-checklist';
import { NOW, recordWith, TERMS } from '../../_testing/auction-fixture';
import {
  ANSWERS,
  auctionWithForm,
  FORM_DEFINITION,
  formWith,
  PROFILE,
} from '../../_testing/form-fixture';
import { publicAuctionQueries } from '../publicAuctionQueries';
import { useStepForm } from '../useStepForm';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getOwnStepForm: jest.fn(),
  getDefinitionRevision: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {}, API_URL: 'http://backend.test' }));

const reader = { reader: 'bela' as string | null, isKnown: true };
jest.mock('../useReader', () => ({ useReader: () => reader }));

const readForm = jest.mocked(getOwnStepForm);
const readDefinition = jest.mocked(getDefinitionRevision);

const TAKES_PART = recordWith('NA', { [TERMS]: 'COMPLETED', [PROFILE]: 'PENDING' });

function stepForm(record: OwnParticipant | null, client = new QueryClient()) {
  const entry = entryOf(checklistOf(auctionWithForm(), record, NOW), PROFILE)!;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useStepForm('a1', entry), { wrapper }).result;
}

async function ready(form: ReturnType<typeof stepForm>) {
  await waitFor(() => expect(form.current.kind).toBe('READY'));
  if (form.current.kind !== 'READY') throw new Error('The form was not read.');
  return form.current;
}

beforeEach(() => {
  reader.reader = 'bela';
  reader.isKnown = true;
  readForm.mockReset().mockResolvedValue(formWith());
  readDefinition.mockReset().mockResolvedValue(FORM_DEFINITION);
});

describe('whose form is read', () => {
  test('until it is known who reads, nothing of a person’s own is read', async () => {
    reader.isKnown = false;

    const form = stepForm(TAKES_PART);

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(readForm).not.toHaveBeenCalled();
    expect(form.current.kind).toBe('LOADING');
  });

  test('someone who takes part keeps their files at the step’s own address', async () => {
    const form = await ready(stepForm(TAKES_PART));

    expect(form.filePlace).toEqual({
      address: `/api/v1/auctions/a1/participants/me/workflow/${PROFILE}/blobs`,
    });
  });

  test('someone who only reads has no files there', async () => {
    const form = await ready(stepForm(null));

    expect(form.filePlace).toBeNull();
  });

  test('answers read while the person took part are not shown once they no longer do', async () => {
    const client = new QueryClient();
    const key = publicAuctionQueries.stepForm('a1', PROFILE, 'bela').queryKey;
    client.setQueryData(key, formWith(ANSWERS));

    const form = await ready(stepForm(null, client));

    expect(form.isAnswered).toBe(false);
    expect(form.values).toEqual({});
  });
});

describe('what the form starts with', () => {
  const withDefault = {
    ...FORM_DEFINITION,
    properties: FORM_DEFINITION.properties!.map((property) =>
      property.name === 'occupation' ? { ...property, defaultValue: 'Trader' } : property,
    ),
  } as DefinitionRevision;

  test('before the first answer: the form’s own defaults', async () => {
    readDefinition.mockResolvedValue(withDefault);

    const form = await ready(stepForm(TAKES_PART));

    expect(form.isAnswered).toBe(false);
    expect(form.values).toEqual({ occupation: 'Trader' });
  });

  test('once answered: the answers, and no default in the place of one left empty', async () => {
    readDefinition.mockResolvedValue(withDefault);
    readForm.mockResolvedValue(formWith({ company: { name: 'Acme' } }));

    const form = await ready(stepForm(TAKES_PART));

    expect(form.isAnswered).toBe(true);
    expect(form.values).toEqual({ company: { name: 'Acme' } });
  });
});

describe('where the answers are kept on the page', () => {
  test('with everything else read about the auctions, so a send reads them again', () => {
    const { queryKey } = publicAuctionQueries.stepForm('a1', PROFILE, 'bela');

    expect(queryKey.slice(0, publicAuctionQueries.all.length)).toEqual([
      ...publicAuctionQueries.all,
    ]);
  });

  test('each step, auction and reader apart', () => {
    const keyOf = (auctionId: string, stepId: string, who: string | null) =>
      JSON.stringify(publicAuctionQueries.stepForm(auctionId, stepId, who).queryKey);
    const keys = [
      keyOf('a1', PROFILE, 'bela'),
      keyOf('a1', 'step-company', 'bela'),
      keyOf('a2', PROFILE, 'bela'),
      keyOf('a1', PROFILE, 'carl'),
    ];

    expect(new Set(keys).size).toBe(4);
  });
});
