/**
 * Auctions, read side: the list, one auction, and the ones that wait for a person. The calls that
 * set an auction up, run it and take part in it belong to tracks 20, 30 and 40.
 */
import type { Api } from './client';
import type { Auction, Schemas, operations } from './types';
import { dataOf, versioned, type Versioned } from './versioned';
import type { Page } from './wire';

/** The list's filters, page and sort, as query parameters. It sorts by `title` only. */
export type AuctionQuery = NonNullable<operations['get-all-auctions']['parameters']['query']>;
/** An optional part of an auction: `unit`, `policies`, `workflow`, or `*` for all three. */
export type AuctionPart = NonNullable<
  NonNullable<operations['get-auction-by-id']['parameters']['header']>['x-expand']
>[number];
/** An auction a job could not move on, or one that waits for the viewer's decision. */
export type AuctionAttention = Schemas['AuctionAttention'];

/**
 * A page of auctions. An item carries its status, schedule and times; its unit (and so its
 * opening price), policies and workflow only when `parts` asks for them. A part the viewer may
 * not read is left out, never refused.
 */
export async function listAuctions(
  api: Api,
  query: AuctionQuery = {},
  parts: AuctionPart[] = [],
): Promise<Page<Auction>> {
  const answer = await api.GET('/api/v1/auctions', {
    params: { query, header: parts.length > 0 ? { 'x-expand': parts } : undefined },
  });
  return dataOf(answer);
}

/** One auction with its setup's version, which every change of the setup sends back as `If-Match`. */
export async function getAuction(
  api: Api,
  id: string,
  parts: AuctionPart[] = ['*'],
): Promise<Versioned<Auction>> {
  const answer = await api.GET('/api/v1/auctions/{id}', {
    params: { path: { id }, header: { 'x-expand': parts } },
  });
  return versioned(answer);
}

export async function listAuctionsNeedingAttention(api: Api): Promise<AuctionAttention[]> {
  return dataOf(await api.GET('/api/v1/auctions/needs-attention'));
}
