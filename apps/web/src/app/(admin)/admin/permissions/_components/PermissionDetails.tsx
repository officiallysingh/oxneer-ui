import { Lock } from 'lucide-react';
import type { Permission, Role } from '@oxneer/api';

import { FormField } from '@/components/common/admin/FormField';
import { TextareaField } from '@/components/common/admin/TextareaField';

import { FIELD_LABELS, fieldId } from '../_lib/permission-form';
import { PermissionFacts } from './PermissionFacts';
import { PermissionNameField } from './PermissionNameField';
import { isNeverChanged } from '../_lib/permission-actions';
import { PermissionSheetFrame } from './PermissionSheetFrame';

interface PermissionDetailsProps {
  permission: Permission;
  implied: Pick<Permission, 'name' | 'label'>[];
  roles: Role[] | null;
}

const NEEDS_A_PERMISSION =
  'You can look at this permission. Changing its label needs another permission.';
const NOBODY_CHANGES_IT =
  'You can look at this permission. It is the platform’s own: nobody can change how it is called or described.';

/** A permission as a viewer sees it who may not change it. */
export function PermissionDetails({ permission, implied, roles }: PermissionDetailsProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PermissionSheetFrame
        title={permission.label}
        description={isNeverChanged(permission) ? NOBODY_CHANGES_IT : NEEDS_A_PERMISSION}
      >
        <PermissionNameField permission={permission} />
        <FormField
          id={fieldId('label')}
          label={FIELD_LABELS.label}
          value={permission.label}
          readOnly
          suffix={<Lock className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />}
        />
        <TextareaField
          id={fieldId('description')}
          label={FIELD_LABELS.description}
          value={permission.description}
          readOnly
        />
        <PermissionFacts implied={implied} roles={roles} />
      </PermissionSheetFrame>
    </div>
  );
}
