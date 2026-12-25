/**
 * What the setup of one auction reads from the backend. The keys start with `auctions`, so a
 * change of an auction reads them again with everything else about auctions.
 */
import {
  getAuction,
  getSetupSummary,
  previewPolicy,
  previewStep,
  type AuctionPolicyInput,
  type WorkflowStepInput,
} from '@oxneer/api';
import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';

/** The same values typed again within this time are not asked about again. */
const PREVIEW_IS_FRESH_MS = 60_000;

export const auctionSetupQueries = {
  /** Everything read about the setup of this auction. */
  of: (auctionId: string) => ['auctions', 'setup', auctionId] as const,
  /**
   * The auction with its unit, rules and steps, and the version of its setup. The wizard reads
   * it again in the background (a job starts the auction, a colleague publishes it), which never
   * moves the version the wizard sends: only its own save and an asked-for reload do.
   */
  auction: (auctionId: string) =>
    queryOptions({
      queryKey: ['auctions', 'setup', auctionId, 'auction'] as const,
      queryFn: () => getAuction(api, auctionId),
      staleTime: 0,
    }),
  /**
   * What each setup screen holds and what is missing, whether the auction can be published,
   * and whether publishing asks until when people can enter. Never taken from an earlier read:
   * a deadline runs out and a named user loses a permission while nobody touches the setup.
   */
  summary: (auctionId: string) =>
    queryOptions({
      queryKey: ['auctions', 'setup', auctionId, 'summary'] as const,
      queryFn: () => getSetupSummary(api, auctionId),
      staleTime: 0,
    }),
  /**
   * The same summary with the evaluation of every rule and step, which then stands in place of
   * its short sentence: for the review's "Show full descriptions". Read only when asked for.
   */
  summaryWithDescriptions: (auctionId: string) =>
    queryOptions({
      queryKey: ['auctions', 'setup', auctionId, 'summary', 'with-descriptions'] as const,
      queryFn: () => getSetupSummary(api, auctionId, { withEvaluations: true }),
      staleTime: 0,
    }),
  /**
   * The platform's words for a policy that is not saved, by name. The policy is part of the key
   * as text: an editor builds it anew on every render. What the auction holds decides the words
   * too (its opening price, its start), and a save reads everything under `of` again.
   */
  policyPreview: (auctionId: string, policyAsText: string) =>
    queryOptions({
      queryKey: ['auctions', 'setup', auctionId, 'policy-preview', policyAsText] as const,
      queryFn: () => previewPolicy(api, auctionId, JSON.parse(policyAsText) as AuctionPolicyInput),
      staleTime: PREVIEW_IS_FRESH_MS,
    }),
  /** The platform's words for a step that is not saved. */
  stepPreview: (auctionId: string, stepAsText: string) =>
    queryOptions({
      queryKey: ['auctions', 'setup', auctionId, 'step-preview', stepAsText] as const,
      queryFn: () => previewStep(api, auctionId, JSON.parse(stepAsText) as WorkflowStepInput),
      staleTime: PREVIEW_IS_FRESH_MS,
    }),
};
