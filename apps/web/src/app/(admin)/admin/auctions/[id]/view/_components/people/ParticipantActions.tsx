'use client';

import { Fragment } from 'react';
import { Loader2, MailX, MoreVertical, Send, Trash2, UserX, type LucideIcon } from 'lucide-react';
import type { Participant } from '@oxneer/api';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@oxneer/ui';

import { ActionMenuItem } from '@/components/common/admin/ActionMenuItem';

import { useParticipantActionStates } from '../../_hooks/useParticipantActionStates';
import type { RowActions } from '../../_hooks/useParticipantRowActions';
import { sendAgainLabelOf, type ParticipantAction } from '../../_lib/participant-actions';
import { displayNameOf } from '../../_lib/people';

interface MenuEntry {
  icon: LucideIcon;
  /** An action that asks before it does anything ends with "…". */
  label: (participant: Participant) => string;
  destructive?: boolean;
}

const ENTRIES: Record<ParticipantAction, MenuEntry> = {
  sendAgain: { icon: Send, label: sendAgainLabelOf },
  cancelInvitation: { icon: MailX, label: () => 'Cancel invitation…' },
  revoke: { icon: UserX, label: () => 'Revoke participation…', destructive: true },
  remove: { icon: Trash2, label: () => 'Remove from auction…', destructive: true },
};

const TRIGGER_CLASS = {
  row: 'h-9 w-9 text-muted-foreground hover:text-foreground',
  // A touch target of 44px on a phone's card.
  card: '-my-1.5 -mr-2 h-11 w-11 shrink-0 text-muted-foreground hover:text-foreground',
} as const;

interface ParticipantActionsProps extends RowActions {
  participant: Participant;
  variant?: keyof typeof TRIGGER_CLASS;
}

/**
 * "⋮" of a participant: what the signed-in user may do to them now. Nothing shows for a
 * participant without an action.
 */
export function ParticipantActions({
  participant,
  moment,
  actions,
  variant = 'row',
}: ParticipantActionsProps) {
  const states = useParticipantActionStates(participant, moment);
  if (states.length === 0) return null;

  const isBusy = actions.busyIds.has(participant.id ?? '');
  const firstDestructive = states.findIndex((state) => ENTRIES[state.action].destructive);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={TRIGGER_CLASS[variant]}
          aria-label={`Actions for ${displayNameOf(participant)}`}
          disabled={isBusy}
        >
          {isBusy ? <Loader2 className="animate-spin" /> : <MoreVertical />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel>Actions</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {states.map((state, index) => {
          const entry = ENTRIES[state.action];
          return (
            <Fragment key={state.action}>
              {index === firstDestructive && index > 0 && <DropdownMenuSeparator />}
              <ActionMenuItem
                state={state}
                icon={entry.icon}
                label={entry.label(participant)}
                destructive={entry.destructive}
                onSelect={() => void actions.ask(state.action, participant)}
              />
            </Fragment>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
