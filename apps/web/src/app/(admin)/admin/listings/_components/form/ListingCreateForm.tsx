'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@oxneer/ui';

import { ControlledFormField } from '@/components/common/admin/ControlledFormField';
import { FormErrorSummary } from '@/components/common/admin/FormErrorSummary';
import { FormSection } from '@/components/common/admin/FormSection';
import { SaveButton } from '@/components/common/admin/SaveButton';
import { StickyActionBar } from '@/components/common/admin/StickyActionBar';

import { useListingCreation } from '../../_hooks/useListingCreation';
import { listingHref } from '../../_lib/listing-actions';
import { LISTING_FIELD_IDS, listingErrorItems } from '../../_lib/listing-form';
import { ListingDetailsFields } from './ListingDetailsFields';

/**
 * The form that creates a listing. When it is created its own page opens, where its pictures,
 * documents and catalogue values are added: they are saved under the listing, so it comes first.
 */
export function ListingCreateForm() {
  const router = useRouter();
  const { form, submit, isCreating } = useListingCreation((id) =>
    router.push(listingHref.edit(id)),
  );
  const { errors, isSubmitted } = form.formState;

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="space-y-6">
      <FormErrorSummary
        errors={isSubmitted ? listingErrorItems(errors) : []}
        action="to create this listing"
      />
      <FormSection
        title="Details"
        description="What the lists and an auction show of the listing, and what a search finds it by."
      >
        <ListingDetailsFields
          control={form.control}
          marksChange={false}
          savedSubCategory={null}
          disabled={isCreating}
        />
      </FormSection>
      <FormSection
        title="Stock"
        description="How many there are to auction. Auctions take their units from it."
      >
        <div className="max-w-[240px]">
          <ControlledFormField
            control={form.control}
            name="quantity"
            id={LISTING_FIELD_IDS.quantity}
            label="Quantity"
            required
            marksChange={false}
            disabled={isCreating}
            inputMode="numeric"
            maxLength={10}
            placeholder="1"
          />
        </div>
        <p className="text-[13px] text-muted-foreground">
          Set once: the quantity cannot be changed after the listing is created.
        </p>
      </FormSection>
      <StickyActionBar status="Next: its pictures, documents and catalogue values">
        <Button asChild variant="ghost">
          <Link href={listingHref.list}>Cancel</Link>
        </Button>
        <SaveButton saving={isCreating} label="Create listing" savingLabel="Creating…" />
      </StickyActionBar>
    </form>
  );
}
