/**
 * Listings: what an auction sells or buys. A listing has a name, a sub-category, tags, a stock,
 * files of its own (`filesOfListing` in `../files`), a thumbnail among its pictures and the
 * values of a catalogue's revision.
 *
 * Once an auction that uses a listing was published, the listing is read-only for good
 * (`editable: false`), also when that auction is cancelled or fails.
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { dataOf, versioned, written, type Versioned, type Written } from '../versioned';
import type { Page } from '../wire';

/** A category or a sub-category as a listing names it. */
export interface ListingCategory {
  id: string;
  name: string;
  /** The name of its icon, or an emoji. */
  icon: string | null;
}

/** The stock of a listing: what no auction holds, and what auctions hold, by auction id. */
export interface ListingStock {
  available: number;
  /** Held for auctions' units until they are awarded or release it. A draft holds stock too. */
  reserved: Record<string, number>;
  /** Awarded to a winner and not yet settled. */
  allocated: Record<string, number>;
  /** Settled by the winner. */
  settled: Record<string, number>;
}

/** The values a listing was saved with for one revision of a catalogue. */
export interface CatalogueValues {
  typeId: string;
  revision: number;
  /** By property name: a group's as an object, a list's as an array. */
  values: Record<string, unknown>;
}

export interface Listing {
  id: string;
  name: string;
  description: string;
  tags: string[];
  category: ListingCategory | null;
  subCategory: ListingCategory | null;
  quantity: ListingStock;
  /** Whether some stock is free for an auction. */
  available: boolean;
  /** False for good once an auction using the listing was published. */
  editable: boolean;
  /**
   * The picture chosen to stand for the listing. Null when none was chosen: its first picture
   * then stands for it (`listingThumbnailAddress`).
   */
  thumbnailId: string | null;
  /** Null in a list, which answers the summary, and for a listing without catalogue values. */
  catalogueValues: CatalogueValues | null;
}

export interface ListingQuery {
  /** Each must be in the name, the description or a tag, whatever the case. Five at most. */
  phrases?: string[];
  /** Only listings with free stock, or only those without. Left out: both. */
  available?: boolean;
  /** Ids of categories: a listing of any of them. */
  categories?: string[];
  /** Ids of sub-categories: a listing of any of them. */
  subCategories?: string[];
  page?: number;
  size?: number;
  /** Only `name` can be sorted by (`name,asc`); anything else is 400 `invalid-sort-property`. */
  sort?: string[];
}

function categoryOf(wire: Schemas['CategoryVM'] | null | undefined): ListingCategory | null {
  if (!wire?.id) return null;
  return { id: wire.id, name: wire.name ?? '', icon: wire.icon ?? null };
}

function catalogueValuesOf(wire: Schemas['ListingVM']['properties']): CatalogueValues | null {
  if (!wire?.typeId || wire.revision == null) return null;
  return { typeId: wire.typeId, revision: wire.revision, values: wire.values ?? {} };
}

function listingOf(wire: Schemas['ListingVM']): Listing {
  return {
    id: wire.id ?? '',
    name: wire.name ?? '',
    description: wire.description ?? '',
    tags: wire.tags ?? [],
    category: categoryOf(wire.category),
    subCategory: categoryOf(wire.subCategory),
    quantity: {
      available: wire.quantity?.available ?? 0,
      reserved: wire.quantity?.reserved ?? {},
      allocated: wire.quantity?.allocated ?? {},
      settled: wire.quantity?.settled ?? {},
    },
    available: wire.available ?? false,
    editable: wire.editable ?? false,
    thumbnailId: wire.thumbnailId ?? null,
    catalogueValues: catalogueValuesOf(wire.properties),
  };
}

/** One page of the listings, each without its catalogue values. */
export async function listListings(api: Api, query: ListingQuery = {}): Promise<Page<Listing>> {
  const answer = await api.GET('/api/v1/listings', { params: { query } });
  const page = dataOf(answer);
  return { ...page, content: (page.content ?? []).map(listingOf) } as Page<Listing>;
}

/**
 * A listing with its catalogue values and its version. 404 `listing-not-found` when it is gone.
 * Its files are read at their own address (`listFiles(api, filesOfListing(id))`).
 */
export async function getListing(api: Api, id: string): Promise<Versioned<Listing>> {
  const answer = await api.GET('/api/v1/listings/{id}', {
    // Without it the backend answers the summary, which leaves the catalogue values out.
    params: { path: { id }, header: { 'x-expand': true } },
  });
  const read = versioned(answer);
  return { data: listingOf(read.data), etag: read.etag };
}

/** What a listing is created with. */
export interface ListingCreation {
  /** 2 to 256 characters. No two listings share a name, whatever the case. */
  name: string;
  /** 2 to 256 characters when given. No two listings share a description. */
  description?: string;
  /** How many are in stock, at least 1. It is set here and by no later call. */
  quantity: number;
  /** The id of the sub-category; the category follows from it. */
  subCategory: string;
  /** Three at most, each 2 to 10 letters or digits, its words one space apart. */
  tags?: string[];
}

/**
 * What of a listing's details a change can name. What is left out stays; `tags: []` takes the
 * tags away. A description cannot be taken away, only replaced. The stock is not among them: the
 * backend reads no `quantity` here.
 */
export interface ListingChange {
  name?: string;
  description?: string;
  subCategory?: string;
  tags?: string[];
}

/**
 * Creates a listing, without files and catalogue values, and answers its id and its version.
 * A name another listing has is 409 `conflict` "A listing with this name already exists", a
 * description another has 409 `conflict` that names nothing; neither names its field. An
 * unknown sub-category is 404 `sub-category-not-found`.
 */
export async function createListing(api: Api, listing: ListingCreation): Promise<Written> {
  const answer = await api.POST('/api/v1/listings', { body: listing });
  return written(answer);
}

/**
 * Changes the details of a listing. `ifMatch` is the `ETag` the listing was read at: 409
 * `resource-changed` when it was changed since. 409 `listing-used-by-published-auction` once an
 * auction using it was published; 400 `empty-update-request` when the change names nothing the
 * backend reads.
 */
export async function updateListing(
  api: Api,
  id: string,
  change: ListingChange,
  ifMatch: string,
): Promise<Written> {
  const answer = await api.PATCH('/api/v1/listings/{id}', {
    params: { path: { id }, header: { 'If-Match': ifMatch } },
    body: change,
  });
  return written(answer);
}

/**
 * 409 `listing-used-by-auction` while an auction holds stock of the listing, a draft too, and
 * for good once an auction using it was published, whatever became of that auction.
 */
export async function deleteListing(api: Api, id: string): Promise<void> {
  await api.DELETE('/api/v1/listings/{id}', { params: { path: { id } } });
}

/**
 * The address of the picture that stands for a listing, relative to the API: the chosen
 * thumbnail, or the first picture uploaded when none was chosen. It needs no session, and
 * answers 404 `listing-thumbnail-not-found` for a listing without a picture.
 */
export function listingThumbnailAddress(listingId: string): string {
  return `/api/v1/listings/${listingId}/thumbnail/content`;
}
