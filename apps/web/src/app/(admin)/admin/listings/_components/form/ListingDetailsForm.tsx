'use client';

import type { Listing } from '@oxneer/api';
import { Button } from '@oxneer/ui';

import { FormErrorSummary } from '@/components/common/admin/FormErrorSummary';
import { FormSection } from '@/components/common/admin/FormSection';
import { SaveButton } from '@/components/common/admin/SaveButton';
import type { VersionedEdit } from '@/hooks/useVersionedEdit';

import { listingErrorItems, type ListingDetailsValues } from '../../_lib/listing-form';
import type { SubCategoryChoice } from '../../_lib/sub-category-choices';
import { ListingDetailsFields } from './ListingDetailsFields';

interface ListingDetailsFormProps {
  edit: VersionedEdit<ListingDetailsValues>;
  /** The listing as it is saved. */
  listing: Listing;
  /** Another form of the page saves: this one waits for the listing's new version. */
  waits: boolean;
}

function savedSubCategoryOf(listing: Listing): SubCategoryChoice | null {
  if (!listing.subCategory) return null;
  return {
    id: listing.subCategory.id,
    name: listing.subCategory.name,
    categoryId: listing.category?.id ?? '',
    categoryName: listing.category?.name ?? '',
  };
}

/** Name, description, sub-category and tags of a listing, saved on their own. */
export function ListingDetailsForm({ edit, listing, waits }: ListingDetailsFormProps) {
  const { errors, isSubmitted } = edit.form.formState;
  const busy = waits || edit.isSaving || edit.isActingBeside;

  return (
    <form noValidate onSubmit={(event) => void edit.submit(event)} className="space-y-4">
      <FormErrorSummary
        errors={isSubmitted ? listingErrorItems(errors) : []}
        action="to save the details"
      />
      <FormSection
        title="Details"
        description="What the lists and an auction show of the listing, and what a search finds it by."
      >
        <ListingDetailsFields
          control={edit.form.control}
          marksChange
          savedSubCategory={savedSubCategoryOf(listing)}
          descriptionRequired={listing.description !== ''}
          disabled={busy}
        />
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
          <span className="mr-auto text-[13px] text-muted-foreground">
            {edit.isDirty ? 'Unsaved changes to the details' : 'No unsaved changes to the details'}
          </span>
          <Button
            type="button"
            variant="ghost"
            onClick={edit.discard}
            disabled={busy || !edit.isDirty}
          >
            Discard
          </Button>
          <SaveButton
            saving={edit.isSaving}
            label="Save details"
            disabled={waits || edit.isActingBeside || !edit.isDirty}
          />
        </div>
      </FormSection>
    </form>
  );
}
