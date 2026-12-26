'use client';

import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@oxneer/ui';

import ErrorAlert from '@/components/common/admin/ErrorAlert';

import type { EntryDialogWords } from '../../../../_lib/act-for-participant';

interface EntryDialogProps {
  words: EntryDialogWords;
  /** What the backend refused that no field shows. */
  said: string | null;
  isSaving: boolean;
  /** False while what is to be entered is still read, or can't be. */
  canSave: boolean;
  onClose: () => void;
  onSave: () => void;
  children: ReactNode;
}

/**
 * The dialog a step is completed or changed in, in the participant's place: what it is about,
 * the fields of the step's kind, and what the backend refused.
 */
export function EntryDialog({
  words,
  said,
  isSaving,
  canSave,
  onClose,
  onSave,
  children,
}: EntryDialogProps) {
  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent data-slot="act-entry" className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">{words.title}</DialogTitle>
          <DialogDescription>{words.description}</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            onSave();
          }}
        >
          {children}
          {/* Mounted with its text, so that a refusal appearing in the open dialog is announced. */}
          {said && (
            <div role="alert">
              <ErrorAlert message={said} />
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
              Cancel
            </Button>
            <Button type="submit" disabled={!canSave || isSaving}>
              {isSaving && <Loader2 className="animate-spin" />}
              {words.saveLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
