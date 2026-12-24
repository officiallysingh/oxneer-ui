import type { ReactNode } from 'react';
import { Lock } from 'lucide-react';

import { ListEmptyState } from './ListEmptyState';

interface NoAccessProps {
  /** What the person may not open, as the navigation names it: "Users". */
  what?: string;
  /** Where to go instead, for example a link to a page the person may open. */
  action?: ReactNode;
}

/** Shown in place of a page, or a part of one, that the signed-in user's permissions do not open. */
export function NoAccess({ what, action }: NoAccessProps) {
  return (
    <div data-slot="no-access">
      <ListEmptyState
        icon={Lock}
        title={what ? `You don’t have access to ${what}` : 'You don’t have access to this page'}
        hint="Your account doesn’t include it. Ask an administrator if you need it."
        action={action}
      />
    </div>
  );
}
