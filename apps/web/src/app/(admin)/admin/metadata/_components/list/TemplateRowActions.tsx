'use client';

import Link from 'next/link';
import { Copy, Pencil, Trash2 } from 'lucide-react';
import { Button, cn } from '@oxneer/ui';

import Tip from '@/components/common/admin/Tip';

/** 44 px on a phone, 36 px with a pointer. */
const ICON_BUTTON = 'h-11 w-11 shrink-0 text-muted-foreground md:h-9 md:w-9';

interface TemplateRowActionsProps {
  /** What the template is called, for the labels of the buttons. */
  name: string;
  /** Where the template is changed. Left out for who may not change it. */
  editHref?: string;
  /** Where a new template is begun from this one's fields. Left out where that is not offered. */
  duplicateHref?: string;
  /** Asks to delete the template. Left out for who may not delete it. */
  onDelete?: () => void;
}

/** The buttons at the end of a row and of a card. A reader gets none: the row opens the view. */
export function TemplateRowActions({
  name,
  editHref,
  duplicateHref,
  onDelete,
}: TemplateRowActionsProps) {
  return (
    // A press on a button is not a press on the row, which opens the view.
    <div className="flex justify-end gap-0.5" onClick={(event) => event.stopPropagation()}>
      {editHref && (
        <Tip label="Edit">
          <Button asChild variant="ghost" size="icon" className={ICON_BUTTON}>
            <Link href={editHref} aria-label={`Edit ${name}`}>
              <Pencil />
            </Link>
          </Button>
        </Tip>
      )}
      {duplicateHref && (
        <Tip label="Duplicate">
          <Button asChild variant="ghost" size="icon" className={ICON_BUTTON}>
            <Link href={duplicateHref} aria-label={`Duplicate ${name}`}>
              <Copy />
            </Link>
          </Button>
        </Tip>
      )}
      {onDelete && (
        <Tip label="Delete">
          <Button
            variant="ghost"
            size="icon"
            className={cn(ICON_BUTTON, 'hover:text-destructive')}
            aria-label={`Delete ${name}`}
            onClick={onDelete}
          >
            <Trash2 />
          </Button>
        </Tip>
      )}
    </div>
  );
}
