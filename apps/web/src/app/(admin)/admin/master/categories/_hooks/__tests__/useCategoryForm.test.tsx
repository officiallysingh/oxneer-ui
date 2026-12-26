import type { ReactNode } from 'react';
import { updateCategory } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';

import type { CategoryFormTarget, CategoryRow } from '../../_lib/category-tree';
import { useCategoryForm, useOpenedTarget } from '../useCategoryForm';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  updateCategory: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }));

const sent = jest.mocked(updateCategory);

const PHONES: CategoryRow = { id: 'c1', name: 'Phones', icon: '📱', subCategories: [] };
const editOfPhones = (saved: CategoryRow): CategoryFormTarget => ({ kind: 'category', saved });

function formOf(target: CategoryFormTarget) {
  const queryClient = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(
    (props: { target: CategoryFormTarget }) =>
      useCategoryForm(props.target, [
        'saved' in props.target ? (props.target.saved as CategoryRow) : PHONES,
      ]),
    { wrapper, initialProps: { target } },
  );
}

beforeEach(() => {
  sent.mockReset().mockResolvedValue(undefined);
  jest.spyOn(toast, 'success').mockImplementation(() => '');
});

test('a name someone else changed meanwhile is not sent back as it was: the list is read again while the form is open', async () => {
  const { result, rerender } = formOf(editOfPhones(PHONES));

  // The list polled: someone else calls the category "Mobiles" now. The form still shows "Phones".
  rerender({ target: editOfPhones({ ...PHONES, name: 'Mobiles' }) });
  act(() => result.current.form.setValue('icon', '☎️'));
  await act(() => result.current.submit());

  await waitFor(() => expect(sent).toHaveBeenCalledTimes(1));
  expect(sent).toHaveBeenCalledWith(expect.anything(), 'c1', { icon: '☎️' });
});

describe('the record a form page is open for', () => {
  const target = editOfPhones(PHONES);

  test('is the one found first, also when the list reads it changed or no longer has it', () => {
    const { result, rerender } = renderHook(
      (props: { found: CategoryFormTarget | null }) => useOpenedTarget(props.found),
      { initialProps: { found: target as CategoryFormTarget | null } },
    );

    rerender({ found: editOfPhones({ ...PHONES, name: 'Mobiles' }) });
    expect(result.current).toBe(target);

    rerender({ found: null });
    expect(result.current).toBe(target);
  });

  test('is none until the list has it: a record made a moment ago is in the next read', () => {
    const { result, rerender } = renderHook(
      (props: { found: CategoryFormTarget | null }) => useOpenedTarget(props.found),
      { initialProps: { found: null as CategoryFormTarget | null } },
    );
    expect(result.current).toBeNull();

    rerender({ found: target });
    expect(result.current).toBe(target);
  });
});
