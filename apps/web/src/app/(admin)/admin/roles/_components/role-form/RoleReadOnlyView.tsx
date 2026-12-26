'use client';

import { useMemo } from 'react';
import type { Role } from '@oxneer/api';
import { Lock } from 'lucide-react';

import { FormField } from '@/components/common/admin/FormField';
import { TextareaField } from '@/components/common/admin/TextareaField';
import type { PermissionGroups } from '@/lib/access/permission-matrix';

import { fieldId, plural, roleToFormValues } from '../../_lib/role-form';
import { PermissionMatrix } from '../PermissionMatrix';
import { RoleSheetBody, RoleSheetHeader } from './RoleFormFrame';

interface RoleReadOnlyViewProps {
  role: Role;
  groups: PermissionGroups;
}

const NOTHING_TO_SET = () => undefined;

/** A role as a viewer sees it who may not change roles: everything shown, nothing to save. */
export function RoleReadOnlyView({ role, groups }: RoleReadOnlyViewProps) {
  const values = roleToFormValues(role);
  const held = useMemo(() => new Set(values.permissions), [values.permissions]);
  const lock = <Lock className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <RoleSheetHeader
        title={role.label}
        description="Only the highest-level administrators change roles. You can look at this one."
      />
      <RoleSheetBody>
        <FormField
          id={fieldId('label')}
          label="Label"
          value={values.label}
          readOnly
          suffix={lock}
        />
        <FormField
          id={fieldId('name')}
          label="Name"
          value={values.name}
          readOnly
          suffix={lock}
          inputClassName="font-mono text-[13.5px]"
        />
        <TextareaField
          id={fieldId('description')}
          label="Description"
          value={values.description}
          readOnly
        />
        <div className="border-t border-border" />
        <div>
          <h3 className="text-base font-semibold text-foreground">Permissions</h3>
          <p className="text-[13px] text-muted-foreground">
            This role gives {plural(values.permissions.length, 'permission')}.
          </p>
        </div>
        <PermissionMatrix groups={groups} selected={held} onSet={NOTHING_TO_SET} disabled />
      </RoleSheetBody>
    </div>
  );
}
