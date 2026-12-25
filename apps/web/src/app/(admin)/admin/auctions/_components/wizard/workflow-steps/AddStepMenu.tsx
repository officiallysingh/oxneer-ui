'use client';

import { Plus } from 'lucide-react';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@oxneer/ui';

import { stepKindLabel, type StepKind } from '../../../_lib/wizard/workflow-steps';

/** The kinds that can still be added, to pick one from. Nothing when every kind is taken. */
export function AddStepMenu({
  kinds,
  disabled = false,
  onPick,
}: {
  kinds: StepKind[];
  disabled?: boolean;
  onPick: (kind: StepKind) => void;
}) {
  if (kinds.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          className="h-8 gap-1.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Add a step
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {kinds.map((kind) => (
          <DropdownMenuItem key={kind} onSelect={() => onPick(kind)}>
            {stepKindLabel(kind)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
