'use client';

import { useRef, useState } from 'react';
import CreatableSelect from 'react-select/creatable';
import type { MultiValue, SelectInstance } from 'react-select';
import { Search } from 'lucide-react';
import { useFocusShortcut } from '@/hooks/useFocusShortcut';
import { ShortcutHint } from './ShortcutHint';

interface PhrasesInputProps {
  value: string[];
  onChange: (phrases: string[]) => void;
  placeholder?: string;
  /** Maximum number of phrases; shows an "n/max" counter and blocks further entries. */
  maxPhrases?: number;
  /** Maximum characters per phrase; longer input shows an inline error and isn't added. */
  maxLength?: number;
  /** Shows a leading search icon. */
  showSearchIcon?: boolean;
  ariaLabel?: string;
  /** A key (e.g. "/") that focuses the input from anywhere on the page; shown as a hint. */
  shortcutKey?: string;
}

interface Option {
  label: string;
  value: string;
}

export function PhrasesInput({
  value,
  onChange,
  placeholder = 'Type a phrase and press Enter...',
  maxPhrases,
  maxLength,
  showSearchIcon = false,
  ariaLabel,
  shortcutKey,
}: PhrasesInputProps) {
  const [inputValue, setInputValue] = useState('');
  const selectRef = useRef<SelectInstance<Option, true>>(null);

  useFocusShortcut(shortcutKey, () => selectRef.current?.focus());

  const options: Option[] = value.map((p) => ({ label: p, value: p }));
  const atLimit = maxPhrases !== undefined && value.length >= maxPhrases;
  const tooLong = maxLength !== undefined && inputValue.trim().length > maxLength;
  const invalid = tooLong || (atLimit && inputValue.length > 0);

  const addPhrase = (input: string) => {
    const phrase = input.trim();
    if (!phrase || value.includes(phrase) || atLimit || tooLong) return;
    onChange([...value, phrase]);
    setInputValue('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!inputValue) return;
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      addPhrase(inputValue);
    }
  };

  const handleChange = (selected: MultiValue<Option>) => {
    onChange(selected.map((s) => s.value));
  };

  const hasCounter = maxPhrases !== undefined;
  const trailingWidth = (hasCounter ? 2.5 : 0) + (shortcutKey ? 1.5 : 0);

  return (
    <div className="space-y-1">
      <div className="relative">
        {showSearchIcon && (
          <Search
            className="pointer-events-none absolute left-3 top-1/2 z-[1] h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
        )}
        <CreatableSelect<Option, true>
          ref={selectRef}
          isMulti
          menuIsOpen={false}
          aria-label={ariaLabel}
          aria-invalid={invalid}
          components={{ DropdownIndicator: null }}
          inputValue={inputValue}
          onInputChange={(val) => setInputValue(val)}
          value={options}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onBlur={() => addPhrase(inputValue)}
          placeholder={atLimit ? `Limit of ${maxPhrases} terms reached` : placeholder}
          styles={{
            control: (base, state) => ({
              ...base,
              backgroundColor: 'var(--background)',
              borderColor: invalid
                ? 'var(--destructive)'
                : state.isFocused
                  ? 'var(--primary)'
                  : 'var(--input)',
              boxShadow: state.isFocused
                ? '0 0 0 2px color-mix(in oklab, var(--primary) 20%, transparent)'
                : 'none',
              borderRadius: '0.375rem',
              minHeight: '2.5rem',
              paddingLeft: showSearchIcon ? '1.75rem' : undefined,
              paddingRight: trailingWidth ? `${trailingWidth + 0.25}rem` : undefined,
              '&:hover': { borderColor: 'color-mix(in oklab, var(--primary) 50%, transparent)' },
            }),
            multiValue: (base) => ({
              ...base,
              backgroundColor: 'color-mix(in oklab, var(--primary) 10%, transparent)',
              border: '1px solid color-mix(in oklab, var(--primary) 20%, transparent)',
              borderRadius: '9999px',
              padding: '0 2px',
            }),
            multiValueLabel: (base) => ({
              ...base,
              color: 'var(--primary)',
              fontSize: '0.75rem',
              fontWeight: 500,
              padding: '1px 4px',
            }),
            multiValueRemove: (base) => ({
              ...base,
              color: 'var(--primary)',
              borderRadius: '9999px',
              '&:hover': {
                backgroundColor: 'color-mix(in oklab, var(--destructive) 10%, transparent)',
                color: 'var(--destructive)',
              },
            }),
            input: (base) => ({
              ...base,
              color: 'var(--foreground)',
              fontSize: '0.875rem',
            }),
            placeholder: (base) => ({
              ...base,
              color: 'var(--muted-foreground)',
              fontSize: '0.875rem',
              // One line in a narrow bar: the hint is cut short, the field keeps its height.
              minWidth: 0,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }),
            menu: () => ({ display: 'none' }),
          }}
        />
        {(hasCounter || shortcutKey) && (
          <span className="pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-2 text-xs text-muted-foreground">
            {hasCounter && (
              <span aria-live="polite">
                {value.length}/{maxPhrases}
              </span>
            )}
            {shortcutKey && <ShortcutHint shortcutKey={shortcutKey} />}
          </span>
        )}
      </div>
      {tooLong && (
        <p className="flex justify-between text-xs font-medium text-destructive" role="alert">
          <span>Each term can be up to {maxLength} characters</span>
          <span className="font-semibold">
            {inputValue.trim().length}/{maxLength}
          </span>
        </p>
      )}
    </div>
  );
}
