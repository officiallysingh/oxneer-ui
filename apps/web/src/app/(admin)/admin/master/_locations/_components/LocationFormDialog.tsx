'use client';

import type { ReactNode } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@oxneer/ui';

import { SaveButton } from '@/components/common/admin/SaveButton';

interface LocationFormDialogProps {
  open: boolean;
  title: string;
  description: string;
  onClose: () => void;
  /** The form, mounted anew at each opening. */
  children: ReactNode;
}

/** The dialog a state, a city or an area is added or changed in. */
export function LocationFormDialog({
  open,
  title,
  description,
  onClose,
  children,
}: LocationFormDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

interface LocationFormBodyProps {
  onSubmit: () => void;
  onCancel: () => void;
  isSaving: boolean;
  saveLabel: string;
  children: ReactNode;
}

/** The fields of a form in the dialog, with its two buttons. */
export function LocationFormBody({
  onSubmit,
  onCancel,
  isSaving,
  saveLabel,
  children,
}: LocationFormBodyProps) {
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className="space-y-4"
    >
      {children}
      <DialogFooter className="gap-2 pt-1">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
        <SaveButton saving={isSaving} label={saveLabel} />
      </DialogFooter>
    </form>
  );
}
