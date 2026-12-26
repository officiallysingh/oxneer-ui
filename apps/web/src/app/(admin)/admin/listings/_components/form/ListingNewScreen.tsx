'use client';

import { TemplateFormPage } from '@/app/(admin)/admin/metadata/_components/form/TemplateFormPage';
import { Can } from '@/components/common/admin/Can';
import { NoAccess } from '@/components/common/admin/NoAccess';
import { P } from '@/lib/permissions';

import { LISTINGS_LIST } from '../../_lib/listing-actions';
import { ListingCreateForm } from './ListingCreateForm';

/** The page that creates a listing, for who may. */
export function ListingNewScreen() {
  return (
    <Can permission={P.listings.create} fallback={<NoAccess />}>
      <TemplateFormPage
        list={LISTINGS_LIST}
        title="New listing"
        description="What an auction sells or buys: its name, where it is filed and how many there are."
      >
        <ListingCreateForm />
      </TemplateFormPage>
    </Can>
  );
}
