'use client';

import type { Control } from 'react-hook-form';

import { ControlledFormField } from '@/components/common/admin/ControlledFormField';
import { ControlledTagsField } from '@/components/common/admin/ControlledTagsField';
import { ControlledTextareaField } from '@/components/common/admin/ControlledTextareaField';

import {
  DESCRIPTION_MAX,
  LISTING_FIELD_IDS,
  NAME_MAX,
  TAGS_MAX,
  type ListingDetailsValues,
} from '../../_lib/listing-form';
import type { SubCategoryChoice } from '../../_lib/sub-category-choices';
import { SubCategoryField } from './SubCategoryField';

interface ListingDetailsFieldsProps<Values extends ListingDetailsValues> {
  control: Control<Values>;
  /** Whether a value that differs from the saved one is marked. Off in the form that creates. */
  marksChange: boolean;
  /** The sub-category the listing is saved with. Null in the form that creates. */
  savedSubCategory: SubCategoryChoice | null;
  /** A listing saved with a description keeps one. */
  descriptionRequired?: boolean;
  disabled?: boolean;
}

/** Name, description, sub-category and tags: what a listing can be changed in. */
export function ListingDetailsFields<Values extends ListingDetailsValues>({
  control,
  marksChange,
  savedSubCategory,
  descriptionRequired = false,
  disabled,
}: ListingDetailsFieldsProps<Values>) {
  // The fields are known by name, whatever else the form holds.
  const details = control as unknown as Control<ListingDetailsValues>;

  return (
    <>
      <ControlledFormField
        control={details}
        name="name"
        id={LISTING_FIELD_IDS.name}
        label="Name"
        required
        marksChange={marksChange}
        disabled={disabled}
        maxLength={NAME_MAX}
        placeholder="iPhone 14"
        hint="No two listings have the same name."
      />
      <ControlledTextareaField
        control={details}
        name="description"
        id={LISTING_FIELD_IDS.description}
        label="Description"
        required={descriptionRequired}
        optional={!descriptionRequired}
        marksChange={marksChange}
        disabled={disabled}
        maxLength={DESCRIPTION_MAX}
        rows={3}
        placeholder="iPhone 14, 128 GB, midnight black, sealed box"
      />
      <SubCategoryField
        control={details}
        saved={savedSubCategory}
        disabled={disabled}
        marksChange={marksChange}
      />
      <ControlledTagsField
        control={details}
        name="tags"
        id={LISTING_FIELD_IDS.tags}
        max={TAGS_MAX}
        hint={`Up to ${TAGS_MAX}, each 2 to 10 letters or digits. The search finds a listing by them.`}
        disabled={disabled}
        marksChange={marksChange}
      />
    </>
  );
}
