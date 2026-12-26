'use client';

import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { Button, Skeleton } from '@oxneer/ui';

import { OPEN_EDITOR_SLOT, useOpenEditor } from '../../../_hooks/useOpenEditor';
import { useSavedLine } from '../../../_hooks/useSavedLine';
import { RowProblem } from '../offer-rules/DoesNotApply';

/**
 * The frame of a saved thing edited on its own, in its row: its fields, what a refused save
 * said, and the way out with or without saving.
 */
export function InlineEditor({
  label,
  saveLabel,
  busy,
  problem,
  onSave,
  onCancel,
  children,
}: {
  /** The editor's name, for assistive technology. */
  label: string;
  saveLabel: string;
  /** The save is on its way. */
  busy: boolean;
  /** What a refused save said about the thing as a whole. */
  problem: string | null;
  onSave: () => void;
  onCancel: () => void;
  children: ReactNode;
}) {
  const editor = useOpenEditor();
  return (
    <div
      ref={editor}
      data-slot={OPEN_EDITOR_SLOT}
      role="group"
      aria-label={label}
      className="space-y-3 rounded-md border border-border bg-muted/30 px-3 py-3"
    >
      {children}
      <RowProblem message={problem} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" size="sm" disabled={busy} onClick={onSave}>
          {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden />}
          {saveLabel}
        </Button>
      </div>
    </div>
  );
}

/** Said in place of a line the summary did not give: it could not be read, or does not name the rule. */
export const SAVED_LINE_NOT_READ = 'Saved. Its summary could not be read.';
export const SAVED_LINE_BEING_READ = 'Reading its summary';

/**
 * A saved rule or step in the platform's line: the setup summary's sentence about it, as the
 * review shows it. Never a sentence of the screen's own.
 */
export function SavedLineText({ id }: { id: string | null | undefined }) {
  const { line, isBeingRead } = useSavedLine(id);
  if (line) return <span data-slot="saved-line-text">{line}</span>;
  if (isBeingRead) {
    return (
      <Skeleton
        role="status"
        aria-label={SAVED_LINE_BEING_READ}
        className="inline-block h-4 w-56 max-w-full align-middle"
      />
    );
  }
  return <span className="text-muted-foreground">{SAVED_LINE_NOT_READ}</span>;
}

/** A saved rule said in the platform's line, with what can be done with it at the end. */
export function SavedLine({
  id,
  children,
}: {
  /** The id of the saved rule or step. */
  id: string | null | undefined;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-border px-3 py-1.5 text-sm">
      <div className="min-w-0 flex-1 text-foreground">
        <SavedLineText id={id} />
      </div>
      {children}
    </div>
  );
}
