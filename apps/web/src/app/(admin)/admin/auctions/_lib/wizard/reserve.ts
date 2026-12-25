/**
 * The reserve price of an auction: the least the auctioneer accepts in a forward auction, the
 * most they pay in a reverse one. The form takes it as a price. The backend keeps it as a policy
 * that holds a margin on the opening price, so what is sent is the distance between the two
 * (setup.md, "The reserve price").
 */
import {
  nameOf,
  type Auction,
  type AuctionPolicy,
  type ReservePricePolicy,
  type ReservePricePolicyInput,
} from '@oxneer/api';

import type { BasicsState, ReserveVisibility } from './types';

type ReserveOfForm = Pick<
  BasicsState,
  'direction' | 'openingPrice' | 'reserveEnabled' | 'reserveAmount' | 'reserveVisibility'
>;

const SENT_VISIBILITY: Record<ReserveVisibility, ReservePricePolicyInput['visibility']> = {
  HIDDEN: 'HIDDEN',
  SHOWN: 'VISIBLE',
  MET_ONLY: 'VISIBLE_ONCE_MET',
};

const RESERVE_OFF = {
  reserveEnabled: false,
  reserveAmount: '',
  reserveVisibility: 'HIDDEN',
} as const;

/** Two margins that differ by less than this are the same amount. */
const SAME_AMOUNT = 1e-9;

function decimalsOf(typed: string): number {
  const [, fraction = ''] = typed.trim().split('.');
  return fraction.length;
}

/**
 * How far the reserve lies from the opening price, on the side its direction gives it. Counted
 * in the smallest unit typed: as floats 100.3 less 100.1 is 0.20000000000000284, which the
 * backend would refuse as more decimals than the currency has.
 */
function marginOf(basics: ReserveOfForm): number | null {
  const opening = parseFloat(basics.openingPrice);
  const reserve = parseFloat(basics.reserveAmount);
  if (Number.isNaN(opening) || Number.isNaN(reserve)) return null;

  const scale = 10 ** Math.max(decimalsOf(basics.openingPrice), decimalsOf(basics.reserveAmount));
  const above = (Math.round(reserve * scale) - Math.round(opening * scale)) / scale;
  const margin = basics.direction === 'FORWARD' ? above : -above;
  // The screen keeps the reserve on its side of the opening price; the backend takes no margin below zero.
  return Math.max(0, margin);
}

/** A saved margin as an amount: a percentage is one of the opening price. */
function amountOf(policy: ReservePricePolicy, openingPrice: number): number {
  if (nameOf(policy.basis) === 'PERCENTAGE_BASED') return (openingPrice * policy.value) / 100;
  return policy.value;
}

function visibilityOfForm(policy: ReservePricePolicy): ReserveVisibility {
  const sent = nameOf(policy.visibility);
  const choices = Object.keys(SENT_VISIBILITY) as ReserveVisibility[];
  return choices.find((choice) => SENT_VISIBILITY[choice] === sent) ?? 'HIDDEN';
}

/** The reserve price as its policy, or null when it is off or a price is still missing. */
export function reservePolicyOf(basics: ReserveOfForm): ReservePricePolicyInput | null {
  if (!basics.reserveEnabled) return null;
  const margin = marginOf(basics);
  if (margin === null) return null;
  return {
    type: 'RESERVE_PRICE_POLICY',
    name: basics.direction === 'FORWARD' ? 'Reserve price' : 'Maximum price',
    basis: 'AMOUNT_BASED',
    value: margin,
    visibility: SENT_VISIBILITY[basics.reserveVisibility],
  };
}

/** The reserve price policy among an auction's policies. An auction has at most one. */
export function reservePolicyAmong(
  policies: readonly AuctionPolicy[] | null | undefined,
): ReservePricePolicy | undefined {
  return policies?.find(
    (policy): policy is ReservePricePolicy => nameOf(policy.type) === 'RESERVE_PRICE_POLICY',
  );
}

/** A saved reserve as the form holds it: the price itself, and who sees it. */
export function reserveBasicsOf(
  policy: ReservePricePolicy | undefined,
  openingPrice: string,
  direction: BasicsState['direction'],
): Pick<BasicsState, 'reserveEnabled' | 'reserveAmount' | 'reserveVisibility'> {
  if (!policy) return RESERVE_OFF;
  const reserveVisibility = visibilityOfForm(policy);
  const opening = parseFloat(openingPrice);
  if (Number.isNaN(opening)) return { reserveEnabled: true, reserveAmount: '', reserveVisibility };

  const margin = amountOf(policy, opening);
  const reserve = direction === 'FORWARD' ? opening + margin : opening - margin;
  // A sum of floats carries noise far behind the decimals any currency has.
  return {
    reserveEnabled: true,
    reserveAmount: String(Number(reserve.toFixed(6))),
    reserveVisibility,
  };
}

/** What a save has to do to the saved reserve price. */
export type ReserveWrite =
  | { kind: 'add'; policy: ReservePricePolicyInput }
  | { kind: 'change'; policyId: string; policy: ReservePricePolicyInput }
  | { kind: 'remove'; policyId: string };

/**
 * The write that makes the saved reserve what the form holds, or null when it is that already.
 * A reserve saved as a percentage stays one until its price or who sees it is changed here.
 */
export function reserveWriteOf(
  saved: ReservePricePolicy | undefined,
  basics: ReserveOfForm,
): ReserveWrite | null {
  const policy = reservePolicyOf(basics);
  if (!saved?.id) return policy ? { kind: 'add', policy } : null;
  if (!basics.reserveEnabled) return { kind: 'remove', policyId: saved.id };
  if (!policy) return null;

  const savedMargin = amountOf(saved, parseFloat(basics.openingPrice));
  const sameMargin = Math.abs(savedMargin - policy.value) < SAME_AMOUNT;
  const sameVisibility = nameOf(saved.visibility) === policy.visibility;
  return sameMargin && sameVisibility ? null : { kind: 'change', policyId: saved.id, policy };
}

/**
 * Why the typed reserve can't be saved, as far as the screen can tell. How many decimals the
 * currency has is the backend's to say.
 */
export function reserveProblem(basics: ReserveOfForm): string | undefined {
  if (!basics.reserveEnabled) return undefined;
  const reserve = parseFloat(basics.reserveAmount);
  if (!basics.reserveAmount || Number.isNaN(reserve) || reserve <= 0) {
    return 'Enter a reserve above zero, or switch the reserve off.';
  }
  const opening = parseFloat(basics.openingPrice);
  if (!(opening > 0)) return undefined;
  // The backend keeps the reserve as a margin on the opening price, never below zero.
  if (basics.direction === 'FORWARD' && reserve < opening) {
    return 'The reserve can’t be below the opening price.';
  }
  if (basics.direction === 'REVERSE' && reserve > opening) {
    return 'The maximum price can’t be above the starting price.';
  }
  return undefined;
}

/** A first acceptance clock takes no reserve price: the first participant to accept wins. */
export function takesNoReserve(protocol: Auction['protocol']): boolean {
  if (!protocol || nameOf(protocol.mechanism) !== 'CLOCKED') return false;
  return 'format' in protocol && nameOf(protocol.format) === 'FIRST_ACCEPTANCE';
}
