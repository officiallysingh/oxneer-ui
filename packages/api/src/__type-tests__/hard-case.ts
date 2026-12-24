/**
 * A type test: nothing here runs. `npm run typecheck` compiles it, and that is the test.
 *
 * It holds the hardest case the generated types have to carry (an auction with its status, a
 * policy, a step, `If-Match` and a Problem) and the mistakes that must not compile. Each
 * `@ts-expect-error` line fails the typecheck when the mistake below it starts to compile.
 */
import createClient from 'openapi-fetch';

import type { Auction, AuctionStatusName, ProblemDetails, Schemas, paths } from '../types';
import { isKind, labelOf, nameOf, type Page } from '../wire';

const api = createClient<paths>({ baseUrl: 'http://localhost:8090', credentials: 'include' });

export async function readAndChangeAnAuction(id: string) {
  const read = await api.GET('/api/v1/auctions/{id}', {
    params: { path: { id }, header: { 'x-expand': ['*'] } },
  });
  if (read.error) {
    const problem: ProblemDetails = read.error;
    return problem.code;
  }
  const auction: Auction = read.data;
  const etag = read.response.headers.get('ETag') ?? '';

  // The status is one of ten names, with its label.
  const status: AuctionStatusName = nameOf(auction.status.type);
  const label: string = labelOf(auction.status.type);
  // @ts-expect-error a status that does not exist
  const isFinished = status === 'FINISHED';

  // A policy narrows to the subtype its type names.
  for (const policy of auction.policies ?? []) {
    if (isKind(policy, 'SOFT_CLOSE_POLICY')) {
      const duration: string = policy.duration;
      const reference: 'FROM_AUCTION_END_TIME' | 'FROM_LATEST_OFFER_TIME' = nameOf(
        policy.reference,
      );
      const limit: number | null | undefined = policy.limit;
      void [duration, reference, limit];
    }
    if (isKind(policy, 'PRICE_PROGRESSION_POLICY')) void policy.policies.length;
    // @ts-expect-error only a soft close has a duration
    void policy.duration;
    // @ts-expect-error a kind that does not exist
    void isKind(policy, 'HARD_CLOSE_POLICY');
  }

  // So does a step.
  for (const step of auction.workflow ?? []) {
    if (isKind(step, 'TNC_FORM_STEP')) void [step.tncText, labelOf(step.phase)];
    if (isKind(step, 'PRE_AUCTION_PAYMENT_STEP')) {
      void [step.heads.map((head) => head.name), nameOf(step.mode)];
    }
  }

  // A change must carry If-Match, and may send one field alone.
  const saved = await api.PATCH('/api/v1/auctions/{id}', {
    params: { path: { id }, header: { 'If-Match': etag } },
    body: { title: 'New title' },
  });
  const successes: string[] | undefined = saved.data?.successes;
  await api.PATCH('/api/v1/auctions/{id}', {
    // @ts-expect-error If-Match is missing
    params: { path: { id } },
    body: { title: 'New title' },
  });

  // A request names the kind as a plain string and leaves out what the backend fills in.
  await api.POST('/api/v1/auctions/{id}/pre-auction-rules', {
    params: { path: { id } },
    body: { steps: [{ type: 'TNC_FORM_STEP', mandatory: true, tncText: 'Be nice.' }] },
  });
  await api.POST('/api/v1/auctions/{id}/pre-auction-rules', {
    params: { path: { id } },
    // @ts-expect-error a request does not take the pair an answer writes
    body: { steps: [{ type: { TNC_FORM_STEP: 'Terms' }, mandatory: true, tncText: 'Be nice.' }] },
  });
  const softClose: Schemas['SoftClosePolicyInput'] = {
    type: 'SOFT_CLOSE_POLICY',
    reference: 'FROM_LATEST_OFFER_TIME',
    duration: 'PT2M',
  };

  return { isFinished, label, successes, softClose };
}

/** An evaluation's one-line result is a text, although the document gives it no type (BF-00-20). */
export function resultOf(evaluation: Schemas['Evaluation']): string {
  const result: string | null | undefined = evaluation.result;
  return result ?? '';
}

/** A list answers its items and its page; neither needs a null check. */
export function countAuctions(answer: Schemas['PageResourceAuctionVM']): number {
  const page: Page<Auction> = answer;
  return page.content.length + page.page.totalRecords;
}

/** An auction always names its currency, its zone and its rounding; money and times are shown by them. */
export function moneySettingsOf(auction: Auction): [string, string, string] {
  const { currency, timeZone, roundingMode } = auction.settings;
  return [currency, timeZone, roundingMode];
}
