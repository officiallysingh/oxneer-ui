'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Check, Loader2, Plus, Search } from 'lucide-react';
import { Popover, PopoverAnchor, PopoverContent, cn } from '@oxneer/ui';

import { inputClass } from './wizard-ui';

interface SearchPickerProps<Option> {
  /** The id a visible label points at. A field without one gives `label`. */
  id?: string;
  /** The field's name for a screen reader, where no visible label names it. */
  label?: string;
  /** What the list of options holds, e.g. "Users who can be named". */
  listLabel: string;
  placeholder: string;
  disabled?: boolean;
  invalid?: boolean;
  typed: string;
  onTyped: (typed: string) => void;
  /** The field was opened: the options are wanted from now on. */
  onOpen?: () => void;
  options: Option[];
  keyOf: (option: Option) => string;
  /** Picked already: marked, and not picked again. */
  isPicked: (option: Option) => boolean;
  onPick: (option: Option) => void;
  renderOption: (option: Option) => ReactNode;
  /** The words on an option that can be picked and on one that is, e.g. "Add" and "Added". */
  pickWord: string;
  pickedWord: string;
  isSearching: boolean;
  /** Said in place of the options: the search failed, or found nothing. */
  notice?: ReactNode;
  /** Under the options: how many are shown of how many. */
  footer?: ReactNode;
  /** One pick is all the field takes: the list closes after it. */
  closeOnPick?: boolean;
  className?: string;
}

/**
 * A search field that lists what matches under it, with the keyboard of a combobox: arrows move
 * through the options, Enter picks, Escape closes. The search itself is the caller's: it gets
 * what is typed and gives the options. The list opens on a click, on typing and on an arrow
 * key. Focus stays in the field, so typing keeps narrowing.
 */
export function SearchPicker<Option>({
  id,
  label,
  listLabel,
  placeholder,
  disabled,
  invalid,
  typed,
  onTyped,
  onOpen,
  options,
  keyOf,
  isPicked,
  onPick,
  renderOption,
  pickWord,
  pickedWord,
  isSearching,
  notice,
  footer,
  closeOnPick,
  className,
}: SearchPickerProps<Option>) {
  const listId = useId();
  const anchorRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const show = () => {
    onOpen?.();
    setOpen(true);
  };
  const optionId = (index: number) => `${listId}-option-${index}`;

  const pick = (option: Option) => {
    if (isPicked(option)) return;
    onPick(option);
    if (closeOnPick) setOpen(false);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (event.key === 'Enter') {
      // Never the form's submit: Enter picks the highlighted option.
      event.preventDefault();
      const option = open ? options[active] : undefined;
      if (option !== undefined) pick(option);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (!open) {
      show();
      return;
    }
    if (options.length === 0) return;
    const step = event.key === 'ArrowDown' ? 1 : -1;
    setActive((index) => (index + step + options.length) % options.length);
  };

  // Keep the highlighted option in view while arrowing through the list.
  useEffect(() => {
    if (!open) return;
    document.getElementById(`${listId}-option-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open, listId]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div ref={anchorRef} data-slot="search-picker" className={cn('relative', className)}>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            id={id}
            type="search"
            role="combobox"
            aria-label={label}
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={
              open && options[active] !== undefined ? optionId(active) : undefined
            }
            aria-invalid={invalid || undefined}
            disabled={disabled}
            value={typed}
            placeholder={placeholder}
            // Not on focus alone: a refused save puts the cursor here, and the list would cover
            // the sentence that says why.
            onClick={show}
            onChange={(event) => {
              onTyped(event.target.value);
              setActive(0);
              show();
            }}
            onKeyDown={onKeyDown}
            className={cn(inputClass, 'pl-9 pr-9')}
          />
          {isSearching && open && (
            <Loader2
              className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground"
              aria-hidden
            />
          )}
        </div>
      </PopoverAnchor>

      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-(--radix-popover-trigger-width) min-w-[280px] overflow-hidden p-0"
        // Keep focus in the search field so typing keeps filtering.
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          if (event.target instanceof Node && anchorRef.current?.contains(event.target)) {
            event.preventDefault();
          }
        }}
      >
        <div
          id={listId}
          role="listbox"
          aria-label={listLabel}
          aria-busy={isSearching}
          className="max-h-80 overflow-y-auto overscroll-contain py-1"
        >
          {notice ? (
            <div className="px-3 py-3 text-xs text-muted-foreground">{notice}</div>
          ) : options.length === 0 && isSearching ? (
            <OptionSkeletons />
          ) : (
            options.map((option, index) => {
              const picked = isPicked(option);
              return (
                <div
                  key={keyOf(option)}
                  id={optionId(index)}
                  role="option"
                  aria-selected={picked}
                  aria-disabled={picked || undefined}
                  // Keep focus in the search field while picking.
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => pick(option)}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 px-3 py-2',
                    index === active && 'bg-muted',
                    picked && 'cursor-default bg-primary/5',
                  )}
                >
                  {renderOption(option)}
                  <PickMark picked={picked} word={picked ? pickedWord : pickWord} />
                </div>
              );
            })
          )}
        </div>

        {footer && !notice && options.length > 0 && (
          <p className="border-t border-border bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground">
            {footer}
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}

function PickMark({ picked, word }: { picked: boolean; word: string }) {
  const Icon = picked ? Check : Plus;
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium',
        picked ? 'bg-success/10 text-success' : 'text-primary',
      )}
    >
      <Icon className="h-3 w-3" aria-hidden />
      {word}
    </span>
  );
}

function OptionSkeletons() {
  return [0, 1, 2].map((key) => (
    <div key={key} className="flex items-center gap-3 px-3 py-2">
      <span className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-muted" />
      <span className="flex-1 space-y-1.5">
        <span className="block h-3 w-1/3 animate-pulse rounded bg-muted" />
        <span className="block h-2.5 w-1/2 animate-pulse rounded bg-muted" />
      </span>
    </div>
  ));
}
