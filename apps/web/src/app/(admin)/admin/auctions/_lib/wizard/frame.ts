/**
 * What the wizard's frame shows of an auction besides its screens: the facts beside the summary
 * and what the screens' lead texts are worded by. All of it is read from the auction as the
 * backend holds it, in the platform's labels.
 */
import { labelOf, nameOf, type Auction } from '@oxneer/api';

import { isByInvitation } from './review';

export type FrameFactKey = 'direction' | 'access' | 'mechanism' | 'regional';

/** One fact of the auction, shown as an icon that says it on hover and focus. */
export interface FrameFact {
  key: FrameFactKey;
  /** The value's name, which picks the icon: `REVERSE`, `PRIVATE`, `CLOCKED`, the currency. */
  name: string;
  /** What the fact is: "Direction". */
  label: string;
  /** Its value, as the platform words it. */
  value: string;
  detail?: string;
}

function regionalDetailOf(timeZone?: string | null, roundingMode?: string | null): string {
  const rounding = roundingMode ? `rounding ${roundingMode.toLowerCase().replace(/_/g, ' ')}` : '';
  const zone = timeZone ? `Time zone ${timeZone}` : '';
  return [zone, rounding].filter(Boolean).join(' · ');
}

/** The facts of an auction, in a fixed order. A fact the auction does not say yet is left out. */
export function frameFactsOf(auction: Auction): FrameFact[] {
  const facts: FrameFact[] = [];
  const { direction, accessibility, protocol, settings } = auction;

  if (direction) {
    facts.push({
      key: 'direction',
      name: nameOf(direction),
      label: 'Direction',
      value: labelOf(direction),
    });
  }
  if (accessibility) {
    facts.push({
      key: 'access',
      name: nameOf(accessibility),
      label: 'Who can join',
      value: labelOf(accessibility),
    });
  }
  // The mechanism is chosen on Offer rules: a draft without them has none.
  if (protocol?.mechanism) {
    facts.push({
      key: 'mechanism',
      name: nameOf(protocol.mechanism),
      label: 'Mechanism',
      value: labelOf(protocol.mechanism),
    });
  }
  if (settings?.currency) {
    facts.push({
      key: 'regional',
      name: settings.currency,
      label: 'Regional settings',
      value: settings.currency,
      detail: regionalDetailOf(settings.timeZone, settings.roundingMode),
    });
  }
  return facts;
}

/** Whether the auction sells. A new auction does until its Basics screen says otherwise. */
export function isForward(auction: Pick<Auction, 'direction'> | undefined): boolean {
  return auction?.direction ? nameOf(auction.direction) !== 'REVERSE' : true;
}

/** What a screen's lead text is worded by: the direction and who can join. */
export function leadContextOf(auction: Auction | undefined): {
  forward: boolean;
  isPrivate: boolean;
} {
  return { forward: isForward(auction), isPrivate: auction ? isByInvitation(auction) : false };
}
