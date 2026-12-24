'use client';

import type { User } from '@oxneer/api';
import { TypeToConfirmDialog } from '@/components/common/admin/TypeToConfirmDialog';
import { deleteWarning } from '../_lib/user-actions';

interface DeleteUserDialogProps {
  /** The user to delete; null closes the dialog. */
  user: User | null;
  onCancel: () => void;
  /** Resolves true when deleted, which closes the dialog. */
  onConfirm: (user: User) => Promise<boolean>;
}

/**
 * Type-the-username confirmation before a delete. The warning is the backend's fixed text: the
 * record is kept, marked, and nothing checks what the user is part of.
 */
export function DeleteUserDialog({ user, onCancel, onConfirm }: DeleteUserDialogProps) {
  const handle = user?.username ?? '';
  return (
    <TypeToConfirmDialog
      open={!!user}
      title="Delete this user"
      description={user ? deleteWarning(user) : ''}
      confirmText={handle}
      confirmLabel="Delete user"
      onCancel={onCancel}
      onConfirm={() => (user ? onConfirm(user) : Promise.resolve(false))}
    />
  );
}
