import type { ReactNode } from 'react';
import { listDataTypes, listRulesOfDataType } from '@oxneer/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import { DefinitionEditorProvider } from '../../../_context';
import { DefinitionEditor } from '../DefinitionEditor';
import { RulesEditor } from '../RulesEditor';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  listDataTypes: jest.fn(),
  listRulesOfDataType: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const dataTypesRead = jest.mocked(listDataTypes);
const rulesRead = jest.mocked(listRulesOfDataType);

function Reading({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  dataTypesRead.mockReset();
  rulesRead.mockReset();
});

test('the types of value that could not be read are said so, and are read again when asked', async () => {
  dataTypesRead
    .mockRejectedValueOnce(new Error('no answer'))
    .mockResolvedValue([{ name: 'STRING', label: 'Text' }]);

  render(
    <Reading>
      <DefinitionEditor path="properties" drafts={[]} onChange={jest.fn()} errors={{}} />
    </Reading>,
  );

  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('The types of value could not be read');
  fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  expect(dataTypesRead).toHaveBeenCalledTimes(2);
});

test('the rules of a type that could not be read are said so: it is not a type that takes no rules', async () => {
  rulesRead.mockRejectedValueOnce(new Error('no answer')).mockResolvedValue([]);

  render(
    <Reading>
      <DefinitionEditorProvider value={{ errors: {}, disabled: false, dataTypes: [] }}>
        <RulesEditor
          path="properties.0.validators"
          dataType="STRING"
          title="Rules"
          rules={[]}
          onChange={jest.fn()}
        />
      </DefinitionEditorProvider>
    </Reading>,
  );

  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('The rules of this type could not be read');
  fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  expect(rulesRead).toHaveBeenCalledTimes(2);
});
