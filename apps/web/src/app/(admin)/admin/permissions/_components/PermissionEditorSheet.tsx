'use client';

import type { Permission, Role } from '@oxneer/api';
import { Sheet, SheetContent } from '@oxneer/ui';

import { usePermissionActionStates } from '../_hooks/usePermissionActionStates';
import { isOffered } from '../_lib/permission-actions';
import { fieldId } from '../_lib/permission-form';
import { impliedBy } from '../_lib/permission-usage';
import { EditPermissionForm } from './EditPermissionForm';
import { PermissionDetails } from './PermissionDetails';

interface PermissionEditorSheetProps {
  /** The permission to show; null closes the sheet. */
  permission: Permission | null;
  all: readonly Permission[];
  /** The roles that include it, or null for a viewer who is not shown roles. */
  roles: Role[] | null;
  onClose: () => void;
}

/** Right-hand sheet of one permission: its form for who may change it, its details otherwise. */
export function PermissionEditorSheet({
  permission,
  all,
  roles,
  onClose,
}: PermissionEditorSheetProps) {
  const mayEdit = isOffered(usePermissionActionStates(permission), 'edit');
  const implied = permission ? impliedBy(permission, all) : [];

  // Left to itself the sheet puts the cursor into its first field, the name, which nobody can
  // change. It goes to the label for who edits, and to the sheet itself for who only reads.
  const focusWhatIsWorkedOn = (event: Event) => {
    event.preventDefault();
    const opened = event.currentTarget as HTMLElement;
    const labelInput = opened.querySelector<HTMLElement>(`#${fieldId('label')}`);
    (mayEdit && labelInput ? labelInput : opened).focus();
  };

  return (
    <Sheet open={!!permission} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        onOpenAutoFocus={focusWhatIsWorkedOn}
        className="flex w-full flex-col gap-0 bg-background p-0 sm:max-w-[560px]"
      >
        {permission && mayEdit && (
          // Keyed so that each permission opens with a form of its own.
          <EditPermissionForm
            key={permission.id}
            permission={permission}
            implied={implied}
            roles={roles}
            onSaved={onClose}
          />
        )}
        {permission && !mayEdit && (
          <PermissionDetails permission={permission} implied={implied} roles={roles} />
        )}
      </SheetContent>
    </Sheet>
  );
}
