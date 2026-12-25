import { addPolicy, deletePolicy, listPolicies, updatePolicy, type Written } from '@oxneer/api';

import { api } from '@/lib/api';

import { reservePolicyAmong, reserveWriteOf, type ReserveWrite } from '../_lib/wizard/reserve';
import type { BasicsState } from '../_lib/wizard/types';
import type { AuctionSetup } from './useAuctionSetup';

function write(auctionId: string, change: ReserveWrite, ifMatch: string): Promise<Written> {
  if (change.kind === 'add') return addPolicy(api, auctionId, change.policy);
  if (change.kind === 'remove') return deletePolicy(api, auctionId, change.policyId);
  return updatePolicy(api, auctionId, change.policyId, change.policy, ifMatch);
}

/**
 * Makes the saved reserve price what the Basics form holds. The auction's `PATCH` has no reserve:
 * once the auction exists it is added, changed or removed as a policy (setup.md, "Later edits").
 * What is saved is read first, so the write is the one the backend's state needs, whatever an
 * earlier save of this screen did or was refused.
 */
export async function saveReservePrice(
  save: AuctionSetup['save'],
  auctionId: string,
  basics: BasicsState,
): Promise<void> {
  const saved = reservePolicyAmong(await listPolicies(api, auctionId, 'RESERVE_PRICE_POLICY'));
  const change = reserveWriteOf(saved, basics);
  if (!change) return;
  await save((ifMatch) => write(auctionId, change, ifMatch));
}
