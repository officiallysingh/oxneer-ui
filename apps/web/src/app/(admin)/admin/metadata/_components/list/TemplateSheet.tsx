'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import type { PropertyDefinition } from '@oxneer/api';
import { Pencil, Trash2 } from 'lucide-react';
import { Button, Sheet, SheetContent, SheetDescription, SheetTitle } from '@oxneer/ui';

import { AttrForm } from '@/components/common/attributes/AttrForm';
import { initialValuesOf } from '@/lib/attributes/form-values';

import { DefinitionOutline } from '../DefinitionOutline';
import { TagsCell } from './TemplateCells';

interface TemplateSheetProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}

/** The sheet a row of a template list opens: the template, read-only. */
export function TemplateSheet({ open, onClose, children }: TemplateSheetProps) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 bg-background p-0 sm:max-w-[640px]"
      >
        {children}
      </SheetContent>
    </Sheet>
  );
}

interface TemplateSheetHeaderProps {
  name: string;
  description: string;
  tags: readonly string[];
  /** What else is said of the template under its name: its revision, that it is deleted. */
  children?: ReactNode;
}

export function TemplateSheetHeader({
  name,
  description,
  tags,
  children,
}: TemplateSheetHeaderProps) {
  return (
    <header className="space-y-1.5 border-b border-border px-5 py-4 pr-12">
      <SheetTitle className="font-display text-lg">{name}</SheetTitle>
      <SheetDescription>{description}</SheetDescription>
      {children}
      {tags.length > 0 && <TagsCell tags={tags} />}
    </header>
  );
}

/** The part of the sheet that scrolls. */
export function TemplateSheetBody({ children }: { children: ReactNode }) {
  return <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">{children}</div>;
}

interface SheetSectionProps {
  title: string;
  children: ReactNode;
}

export function SheetSection({ title, children }: SheetSectionProps) {
  return (
    <section aria-label={title} className="space-y-2.5">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}

const NOTHING_CHANGES = () => {};

/** The fields of a template: their outline, and the form they make. */
export function DefinitionSections({ definitions }: { definitions: PropertyDefinition[] }) {
  return (
    <>
      <SheetSection title="Fields">
        <DefinitionOutline definitions={definitions} />
      </SheetSection>
      <SheetSection title="As a form">
        <AttrForm
          definitions={definitions}
          values={initialValuesOf(definitions)}
          onChange={NOTHING_CHANGES}
          disabled
        />
      </SheetSection>
    </>
  );
}

interface TemplateSheetFooterProps {
  /** Where the template is changed. Left out for who may not change it. */
  editHref?: string;
  /** Asks to delete the template. Left out for who may not delete it. */
  onDelete?: () => void;
}

/** The actions of the view. Nothing at all for a reader. */
export function TemplateSheetFooter({ editHref, onDelete }: TemplateSheetFooterProps) {
  if (!editHref && !onDelete) return null;
  return (
    <footer className="flex justify-end gap-2 border-t border-border px-5 py-3">
      {onDelete && (
        <Button variant="outline" onClick={onDelete}>
          <Trash2 />
          Delete
        </Button>
      )}
      {editHref && (
        <Button asChild>
          <Link href={editHref}>
            <Pencil />
            Edit
          </Link>
        </Button>
      )}
    </footer>
  );
}
