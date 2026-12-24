'use client';

import type { ReactNode } from 'react';

import { useSession } from '@/hooks/useSession';
import type { Permission } from '@/lib/permissions';

interface CanProps {
  /** One permission, or several of which one is enough. */
  permission: Permission | readonly Permission[];
  /** Shown instead, when the user lacks the permission. Nothing by default. */
  fallback?: ReactNode;
  children: ReactNode;
}

/**
 * Shows its children only to a user who holds the permission. For a button outside a menu; the
 * actions of a record come from the feature's table of actions and `ActionMenuItem`.
 */
export function Can({ permission, fallback = null, children }: CanProps) {
  const { viewer } = useSession();
  const allowed =
    typeof permission === 'string' ? viewer.can(permission) : viewer.canAny(permission);

  return <>{allowed ? children : fallback}</>;
}
