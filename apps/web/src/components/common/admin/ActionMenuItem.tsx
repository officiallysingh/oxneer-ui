'use client';

import { useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { DropdownMenuItem, Tooltip, TooltipContent, TooltipTrigger, cn } from '@oxneer/ui';

import type { ActionState } from '@/lib/permissions';

interface ActionMenuItemProps {
  /** From the feature's table of actions. An action that is not offered is not in the table. */
  state: ActionState;
  icon: LucideIcon;
  label: string;
  onSelect: () => void;
  /** Deleting and the like. */
  destructive?: boolean;
}

/**
 * One action of a record in a menu: enabled, or disabled with the reason.
 *
 * A disabled action stays reachable by keyboard and by touch, so that its reason can be read:
 * it shows as a tooltip on hover and focus, and on a tap, which also leaves the menu open.
 */
export function ActionMenuItem({
  state,
  icon: Icon,
  label,
  onSelect,
  destructive = false,
}: ActionMenuItemProps) {
  const [reasonIsShown, setReasonIsShown] = useState(false);

  if (state.enabled) {
    return (
      <DropdownMenuItem
        onSelect={onSelect}
        className={cn(
          destructive && 'text-destructive focus:bg-destructive/10 focus:text-destructive',
        )}
      >
        <Icon className="mr-2 h-4 w-4" aria-hidden />
        {label}
      </DropdownMenuItem>
    );
  }

  return (
    <Tooltip open={reasonIsShown} onOpenChange={setReasonIsShown}>
      <TooltipTrigger asChild>
        <DropdownMenuItem
          aria-disabled
          onSelect={(event) => {
            event.preventDefault();
            setReasonIsShown(true);
          }}
          className="cursor-not-allowed text-muted-foreground/60 focus:bg-transparent focus:text-muted-foreground/60 focus-visible:ring-1 focus-visible:ring-ring"
        >
          <Icon className="mr-2 h-4 w-4" aria-hidden />
          {label}
          <span className="sr-only">(not available: {state.reason})</span>
        </DropdownMenuItem>
      </TooltipTrigger>
      <TooltipContent side="left">{state.reason}</TooltipContent>
    </Tooltip>
  );
}
