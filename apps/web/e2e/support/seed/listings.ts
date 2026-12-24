/** Listings of the real backend: what an auction sells. */
import { uniqueName } from '@oxneer/api/testing';
import type { ApiSession } from '../session';

export interface SeededListing {
  id: string;
  name: string;
}

/** The sub-category every seeded listing is filed under: the first the backend has (it seeds one). */
async function anySubCategoryId(administrator: ApiSession): Promise<string> {
  const { data: subCategories } = await administrator.api.GET('/api/v1/master/sub-categories');
  const id = subCategories?.[0]?.id;
  if (!id) throw new Error('The backend has no sub-category to file a listing under.');
  return id;
}

/**
 * A new listing. The seeded administrator creates it: the role of an auctioneer may not. Name and
 * description are unique on the backend, so each carries letters no earlier run has used.
 */
export async function seedListing(
  seededAdministrator: ApiSession,
  label = 'Seeded phone',
): Promise<SeededListing> {
  const name = `${label} ${uniqueName('lot')}`;
  const { data } = await seededAdministrator.api.POST('/api/v1/listings', {
    body: {
      name,
      description: `${name}, made by the seed`,
      quantity: 1,
      subCategory: await anySubCategoryId(seededAdministrator),
    },
  });
  if (!data?.id) throw new Error(`The backend answered no id for the listing "${name}".`);
  return { id: data.id, name };
}
