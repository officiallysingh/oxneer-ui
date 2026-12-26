'use client';

import { Copy } from 'lucide-react';
import type { Permission } from '@oxneer/api';
import { Button } from '@oxneer/ui';

import { FormField } from '@/components/common/admin/FormField';
import { copyText } from '@/lib/clipboard';

/** The name of a permission: shown, fixed, and copied with one click. */
export function PermissionNameField({ permission }: { permission: Pick<Permission, 'name'> }) {
  return (
    <FormField
      id="permission-name"
      label="Name"
      value={permission.name}
      readOnly
      inputClassName="font-mono text-[13px]"
      hint="The platform’s own name for it. It can’t be changed."
      suffix={
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-muted-foreground hover:text-foreground"
          onClick={() => copyText(permission.name)}
          aria-label="Copy name"
        >
          <Copy />
        </Button>
      }
    />
  );
}
