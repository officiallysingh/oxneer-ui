'use client';

import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { Combobox, Label, Skeleton } from '@oxneer/ui';

import { KINDS } from '@/app/(admin)/admin/metadata/managed-types/_lib/kinds';
import { TextAction } from '@/components/common/admin/TextAction';

import { CATALOGUE_FIELD_ID, type CatalogueChoice } from '../../_lib/catalogue-form';

interface CataloguePickerProps {
  choices: CatalogueChoice[];
  /** The id of the chosen catalogue. Empty: none. */
  value: string;
  onChoose: (choice: CatalogueChoice) => void;
  isReading: boolean;
  /** The catalogues could not be read. */
  problem: Error | null;
  onReadAgain: () => void;
  /** What is wrong with the choice. */
  error?: string;
  disabled: boolean;
}

/** Which catalogue the listing is described by. */
export function CataloguePicker({
  choices,
  value,
  onChoose,
  isReading,
  problem,
  onReadAgain,
  error,
  disabled,
}: CataloguePickerProps) {
  const choose = (id: string) => {
    const choice = choices.find((one) => one.id === id);
    if (choice && choice.id !== value) onChoose(choice);
  };

  return (
    <div className="space-y-1.5 md:max-w-md">
      <Label htmlFor={CATALOGUE_FIELD_ID} className={error ? 'text-destructive' : undefined}>
        Catalogue
      </Label>
      {isReading ? (
        <Skeleton className="h-10 w-full" />
      ) : (
        <Combobox
          id={CATALOGUE_FIELD_ID}
          value={value}
          options={choices.map((choice) => ({
            value: choice.id,
            label: choice.deleted ? `${choice.name} (deleted)` : choice.name,
          }))}
          onChange={choose}
          placeholder="Choose a catalogue"
          disabled={disabled || choices.length === 0}
          className={error ? 'border-destructive' : undefined}
        />
      )}
      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-[13px] text-destructive">
          <AlertCircle aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
      {problem && (
        <p role="alert" className="text-[13px] text-destructive">
          The catalogues could not be read. <TextAction onClick={onReadAgain}>Try again</TextAction>
        </p>
      )}
      {!isReading && !problem && choices.length === 0 && (
        <p className="text-[13px] text-muted-foreground">
          No catalogue has been made yet. Catalogues are made under{' '}
          <Link
            href={KINDS.CATALOGUE.path}
            className="text-foreground underline underline-offset-2"
          >
            Listing catalogues
          </Link>
          .
        </p>
      )}
    </div>
  );
}
