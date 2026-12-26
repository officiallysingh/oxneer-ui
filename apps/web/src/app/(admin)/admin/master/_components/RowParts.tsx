'use client';

import type { ReactNode } from 'react';
import { ChevronDown, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, Skeleton, cn } from '@oxneer/ui';

import Tip from '@/components/common/admin/Tip';

/** 44 px on a phone, 36 px with a pointer. */
const ICON_BUTTON = 'h-11 w-11 shrink-0 text-muted-foreground hover:text-foreground md:h-9 md:w-9';

interface RowToggleProps {
  expanded: boolean;
  onToggle: () => void;
  /** The id of what opens under the row. */
  panelId: string;
  children: ReactNode;
}

/** The left part of a row that opens: the chevron and what the row is. */
export function RowToggle({ expanded, onToggle, panelId, children }: RowToggleProps) {
  const Chevron = expanded ? ChevronDown : ChevronRight;

  return (
    <Button
      type="button"
      variant="ghost"
      onClick={onToggle}
      aria-expanded={expanded}
      aria-controls={expanded ? panelId : undefined}
      className="h-auto min-h-11 min-w-0 flex-1 justify-start gap-2 whitespace-normal px-2 py-1.5 text-left font-normal hover:bg-muted hover:text-foreground md:min-h-9"
    >
      <Chevron aria-hidden className="shrink-0 text-muted-foreground" />
      {/* What wraps on a narrow screen stays under the name, not under the chevron. */}
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
        {children}
      </span>
    </Button>
  );
}

interface RowButtonProps {
  /** What the tooltip says: "Edit city". */
  tip: string;
  /** What a screen reader says: "Edit Pune". */
  label: string;
  onClick: () => void;
}

export function EditRowButton({ tip, label, onClick }: RowButtonProps) {
  return (
    <Tip label={tip}>
      <Button
        variant="ghost"
        size="icon"
        className={ICON_BUTTON}
        onClick={onClick}
        aria-label={label}
      >
        <Pencil />
      </Button>
    </Tip>
  );
}

export function DeleteRowButton({ tip, label, onClick }: RowButtonProps) {
  return (
    <Tip label={tip}>
      <Button
        variant="ghost"
        size="icon"
        className={cn(ICON_BUTTON, 'hover:bg-destructive/10 hover:text-destructive')}
        onClick={onClick}
        aria-label={label}
      >
        <Trash2 />
      </Button>
    </Tip>
  );
}

/** Adds what lies under the row. With a pointer it says what, "City"; on a phone it is the plus alone. */
export function AddUnderRowButton({
  tip,
  label,
  onClick,
  children,
}: RowButtonProps & { children: string }) {
  return (
    <Tip label={tip}>
      <Button
        variant="ghost"
        size="sm"
        className="h-11 shrink-0 gap-1 px-2 text-primary hover:bg-primary/10 hover:text-primary max-md:w-11 md:h-9"
        onClick={onClick}
        aria-label={label}
      >
        <Plus aria-hidden />
        <span className="max-md:hidden">{children}</span>
      </Button>
    </Tip>
  );
}

/** One line in place of what lies under a row: that there is nothing, or that it could not be read. */
export function BranchNote({ children }: { children: ReactNode }) {
  return <p className="px-4 py-3 text-[13px] text-muted-foreground">{children}</p>;
}

/** Stands for what lies under a row while it is read. */
export function BranchSkeleton({ what }: { what: string }) {
  return (
    <div aria-busy="true" aria-label={`Loading ${what}`} className="space-y-3 px-4 py-3.5">
      <Skeleton className="h-3.5 w-40" />
      <Skeleton className="h-3.5 w-56" />
      <Skeleton className="h-3.5 w-32" />
    </div>
  );
}

interface BranchProblemProps {
  /** "cities", "areas". */
  what: string;
  onRetry: () => void;
}

export function BranchProblem({ what, onRetry }: BranchProblemProps) {
  return (
    <BranchNote>
      The {what} could not be read.{' '}
      <Button type="button" variant="link" onClick={onRetry} className="h-auto p-0 text-[13px]">
        Try again
      </Button>
    </BranchNote>
  );
}
