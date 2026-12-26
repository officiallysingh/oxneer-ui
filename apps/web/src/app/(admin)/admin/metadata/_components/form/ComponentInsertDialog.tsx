'use client';

import { useState } from 'react';
import type { Component } from '@oxneer/api';
import { Check, Puzzle, SearchX } from 'lucide-react';
import {
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
} from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import { ListEmptyState } from '@/components/common/admin/ListEmptyState';
import { ProblemState } from '@/components/common/admin/ProblemState';
import { QuickSearchInput } from '@/components/common/admin/QuickSearchInput';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';

import { FieldsSummary } from '../../components/_components/ComponentSummary';
import { componentQueries } from '../../components/_hooks/componentQueries';
import { chosenAmong } from '../../_lib/insertion';
import { componentsQuery } from '../../components/_lib/components-list';

interface ComponentInsertDialogProps {
  open: boolean;
  onClose: () => void;
  /** Takes the component whose fields are to be put in. */
  onInsert: (component: Component) => void;
}

/** Chooses a component whose fields are copied into the fields being built. */
export function ComponentInsertDialog({ open, onClose, onInsert }: ComponentInsertDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Insert a component</DialogTitle>
          <DialogDescription>
            Its fields are copied to the end of the fields. A later change of the component does not
            change the copy.
          </DialogDescription>
        </DialogHeader>
        {/* Mounted anew at each opening, so the search and the choice start empty. */}
        {open && <ComponentChoice onClose={onClose} onInsert={onInsert} />}
      </DialogContent>
    </Dialog>
  );
}

type ComponentChoiceProps = Pick<ComponentInsertDialogProps, 'onClose' | 'onInsert'>;

function ComponentChoice({ onClose, onInsert }: ComponentChoiceProps) {
  const [typed, setTyped] = useState('');
  const [picked, setPicked] = useState<Component | null>(null);
  const words = useDebouncedValue(typed);
  // The first page of what the words find, by name: more words find fewer.
  const read = useQuery(componentQueries.list(componentsQuery(words, 0)));
  const chosen = chosenAmong(picked, read.data?.content);
  const fieldCount = chosen?.properties.length ?? 0;

  const insert = () => {
    if (!chosen) return;
    onInsert(chosen);
    onClose();
  };

  return (
    <>
      <QuickSearchInput
        value={typed}
        onChange={setTyped}
        placeholder="Search components"
        ariaLabel="Search components"
      />
      <ComponentChoices
        components={read.data?.content}
        total={read.data?.page.totalRecords ?? 0}
        problem={read.isError ? read.error : null}
        onRetry={() => void read.refetch()}
        searched={words.trim() !== ''}
        chosenId={chosen?.id}
        onChoose={setPicked}
      />
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="button" disabled={!chosen} onClick={insert}>
          {chosen ? `Insert ${fieldCount} ${fieldCount === 1 ? 'field' : 'fields'}` : 'Insert'}
        </Button>
      </DialogFooter>
    </>
  );
}

interface ComponentChoicesProps {
  /** The components found. Undefined while they are read for the first time. */
  components: Component[] | undefined;
  /** How many the words find in all. */
  total: number;
  problem: unknown;
  onRetry: () => void;
  searched: boolean;
  chosenId: string | undefined;
  onChoose: (component: Component) => void;
}

function ComponentChoices({
  components,
  total,
  problem,
  onRetry,
  searched,
  chosenId,
  onChoose,
}: ComponentChoicesProps) {
  if (!components) {
    if (problem) return <ProblemState problem={problem} what="components" onRetry={onRetry} />;
    return (
      <div aria-busy="true" aria-label="Loading components" className="space-y-2">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }
  if (components.length === 0) {
    return searched ? (
      <ListEmptyState
        icon={SearchX}
        title="No component matches"
        hint="Every word typed must be in its name, its description or its tags."
      />
    ) : (
      <ListEmptyState
        icon={Puzzle}
        title="No components yet"
        hint="A component is made under Templates, Components."
      />
    );
  }

  return (
    <div className="space-y-2">
      <ul aria-label="Components" className="space-y-2">
        {components.map((component) => (
          <li key={component.id}>
            <Button
              type="button"
              variant="outline"
              aria-pressed={component.id === chosenId}
              onClick={() => onChoose(component)}
              // The row holds two lines of its own colours: the fill of a hovered button would hide them.
              className={cn(
                'h-auto w-full justify-between gap-3 whitespace-normal px-3 py-2.5 text-left hover:bg-muted/60 hover:text-foreground',
                component.id === chosenId && 'border-primary bg-primary/10 hover:bg-primary/15',
              )}
            >
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="break-words text-sm font-medium text-foreground">
                  {component.name}
                </span>
                <FieldsSummary component={component} />
              </span>
              {component.id === chosenId && <Check aria-hidden className="shrink-0 text-primary" />}
            </Button>
          </li>
        ))}
      </ul>
      {total > components.length && (
        <p className="text-[13px] text-muted-foreground">
          The first {components.length} of {total}. Type more words to find another.
        </p>
      )}
    </div>
  );
}
