import type { ReactNode } from 'react';
import { updatePermission, type Permission } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';

import { usePermissionEdit } from '../usePermissionEdit';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  updatePermission: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const sent = jest.mocked(updatePermission);

const VIEW_BANKS = {
  id: 'p1',
  name: 'master.data.banks.read',
  label: 'View Banks',
  description: 'Read the banks',
} as Permission;

function editOf(permission: Permission) {
  const queryClient = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(
    (props: { permission: Permission }) =>
      usePermissionEdit({ permission: props.permission, onSaved: jest.fn() }),
    { wrapper, initialProps: { permission } },
  );
}

beforeEach(() => {
  sent.mockReset().mockResolvedValue(undefined);
  jest.spyOn(toast, 'success').mockImplementation(() => '');
});

test('only what the person changed is sent', async () => {
  const { result } = editOf(VIEW_BANKS);

  act(() => result.current.form.setValue('description', 'Look at the banks'));
  await act(() => result.current.submit());

  await waitFor(() => expect(sent).toHaveBeenCalledTimes(1));
  expect(sent).toHaveBeenCalledWith(expect.anything(), 'p1', { description: 'Look at the banks' });
});

test('what someone else changed meanwhile is not sent back as it was: the list is read again while the form is open', async () => {
  const { result, rerender } = editOf(VIEW_BANKS);

  // The list polled: someone else calls the permission "Read Banks" now. The form still shows "View Banks".
  rerender({ permission: { ...VIEW_BANKS, label: 'Read Banks' } });
  act(() => result.current.form.setValue('description', 'Look at the banks'));
  await act(() => result.current.submit());

  await waitFor(() => expect(sent).toHaveBeenCalledTimes(1));
  expect(sent).toHaveBeenCalledWith(expect.anything(), 'p1', { description: 'Look at the banks' });
});

test('a form nothing was typed in sends nothing, whatever the list reads meanwhile', async () => {
  const { result, rerender } = editOf(VIEW_BANKS);

  rerender({ permission: { ...VIEW_BANKS, description: 'Changed by someone else' } });
  await act(() => result.current.submit());

  expect(sent).not.toHaveBeenCalled();
});
