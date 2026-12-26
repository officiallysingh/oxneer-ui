'use client';

import { propertyFilesOfListing, type CatalogueValues } from '@oxneer/api';
import { Button } from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';
import { useWatch } from 'react-hook-form';

import { managedTypeQueries } from '@/app/(admin)/admin/metadata/managed-types/_hooks/managedTypeQueries';
import { revisionLabel } from '@/app/(admin)/admin/metadata/managed-types/_lib/kinds';
import { FormSection } from '@/components/common/admin/FormSection';
import { ProblemState } from '@/components/common/admin/ProblemState';
import { SaveButton } from '@/components/common/admin/SaveButton';
import { AttrForm, AttrFormSkeleton } from '@/components/common/attributes/AttrForm';

import { useCatalogueChoices } from '../../_hooks/useCatalogueChoices';
import type { ListingCatalogueEdit } from '../../_hooks/useListingCatalogueEdit';
import type { CatalogueChoice, CatalogueFormValues } from '../../_lib/catalogue-form';
import { CataloguePicker } from './CataloguePicker';

interface ListingCatalogueFormProps {
  listingId: string;
  catalogue: ListingCatalogueEdit;
  /** The values the listing is saved with. Null: it has none yet. */
  saved: CatalogueValues | null;
  /** Another form of the page saves or takes a new version: this one waits. */
  waits: boolean;
}

/**
 * What the listing tells about itself in the fields of a catalogue, saved on its own. The
 * fields are those of one revision of the catalogue: the one the listing was saved with, until
 * the person moves it to a newer one.
 */
export function ListingCatalogueForm({
  listingId,
  catalogue,
  saved,
  waits,
}: ListingCatalogueFormProps) {
  const { edit } = catalogue;
  const typed = useWatch({ control: edit.form.control }) as CatalogueFormValues;
  const picker = useCatalogueChoices(saved?.typeId ?? null);
  const chosen = picker.choices.find((choice) => choice.id === typed.typeId) ?? null;
  const busy = waits || edit.isSaving || edit.isActingBeside || catalogue.isTurning;
  const hasCatalogue = typed.typeId !== '';

  return (
    <form noValidate onSubmit={(event) => void edit.submit(event)}>
      <FormSection
        id="listing-catalogue"
        title="Catalogue values"
        description="What the listing tells about itself, in the fields of a catalogue. A listing keeps the revision of the catalogue it was saved with."
      >
        {picker.mayChoose ? (
          <CataloguePicker
            choices={picker.choices}
            value={typed.typeId}
            onChoose={catalogue.choose}
            isReading={picker.isReading}
            problem={picker.problem}
            onReadAgain={picker.readAgain}
            error={edit.form.formState.errors.typeId?.message}
            disabled={busy}
          />
        ) : (
          !hasCatalogue && (
            <p className="text-sm text-muted-foreground">
              This listing has no catalogue values. Choosing a catalogue needs the permission to
              read the catalogues.
            </p>
          )
        )}
        {hasCatalogue && (
          <>
            <RevisionNote
              typed={typed}
              chosen={chosen}
              saved={saved}
              onMove={catalogue.moveToRevision}
              disabled={busy}
            />
            <CatalogueFields
              listingId={listingId}
              typed={typed}
              catalogue={catalogue}
              disabled={busy}
            />
          </>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
          <span className="mr-auto text-[13px] text-muted-foreground">
            {edit.isDirty
              ? 'Unsaved changes to the catalogue values'
              : 'No unsaved changes to the catalogue values'}
          </span>
          <Button
            type="button"
            variant="ghost"
            onClick={catalogue.discard}
            disabled={busy || !edit.isDirty}
          >
            Discard
          </Button>
          <SaveButton
            saving={edit.isSaving}
            label="Save catalogue values"
            disabled={waits || edit.isActingBeside || catalogue.isTurning || !edit.isDirty}
          />
        </div>
      </FormSection>
    </form>
  );
}

interface RevisionNoteProps {
  typed: CatalogueFormValues;
  /** The typed catalogue as the picker knows it. Null for who may not read the catalogues. */
  chosen: CatalogueChoice | null;
  saved: CatalogueValues | null;
  onMove: (revision: number) => void;
  disabled: boolean;
}

/** Which revision the fields are of, and what follows from the choice. */
function RevisionNote({ typed, chosen, saved, onMove, disabled }: RevisionNoteProps) {
  const replacesAnother = saved !== null && saved.typeId !== typed.typeId;
  const newer = chosen && !chosen.deleted && typed.revision < chosen.latestRevision;
  const movedOn =
    saved !== null && saved.typeId === typed.typeId && typed.revision > saved.revision;

  return (
    <div role="note" className="space-y-1 text-[13px] text-muted-foreground">
      <p>
        {chosen
          ? `${revisionLabel(typed.revision)} of ${chosen.name}.`
          : `${revisionLabel(typed.revision)}.`}
        {chosen?.deleted &&
          ' This catalogue was deleted. The listing keeps it, and its values can still be changed.'}
        {movedOn &&
          ` The listing is saved with revision ${saved.revision}: what was entered is kept where the fields have the same name.`}
        {replacesAnother && ' Saving replaces the values of the catalogue the listing has now.'}
      </p>
      {newer && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-foreground">
            {revisionLabel(chosen.latestRevision)} is the latest. The listing keeps revision{' '}
            {typed.revision} until it is saved for the newer one.
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onMove(chosen.latestRevision)}
            disabled={disabled}
          >
            Use revision {chosen.latestRevision}
          </Button>
        </p>
      )}
    </div>
  );
}

interface CatalogueFieldsProps {
  listingId: string;
  typed: CatalogueFormValues;
  catalogue: ListingCatalogueEdit;
  disabled: boolean;
}

/** The fields of the revision, by track 00's renderer. A file is uploaded to the listing's own place. */
function CatalogueFields({ listingId, typed, catalogue, disabled }: CatalogueFieldsProps) {
  const fields = useQuery(managedTypeQueries.revision(typed.typeId, typed.revision));

  if (fields.isError) {
    return (
      <ProblemState
        problem={fields.error}
        what="fields of the catalogue"
        onRetry={() => void fields.refetch()}
      />
    );
  }
  if (!fields.data) return <AttrFormSkeleton />;

  return (
    <AttrForm
      definitions={fields.data.properties ?? []}
      values={typed.values}
      onChange={catalogue.setValues}
      errors={catalogue.refused}
      filePlace={propertyFilesOfListing(listingId)}
      disabled={disabled}
    />
  );
}
