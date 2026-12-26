/**
 * What the view of an auction shows in each of the backend's ten statuses: its tabs, what the
 * header counts down to, and who set the status (ui-status C.2; auctioneer.md, "Status → actions
 * → endpoints"). The view has no stages of its own: the status is the platform's.
 */
import type { Auction, AuctionStatus, AuctionStatusName } from '@oxneer/api';

import { statusDetailsOf, statusNameOf } from '@/lib/auction/status';
import { P, type Permission, type Viewer } from '@/lib/permissions';

/** The parts of the view, in the order of the tab strip. */
export const VIEW_TABS = [
  'overview',
  'item',
  'rules',
  'steps',
  'people',
  'live',
  'result',
  'ledger',
  'history',
] as const;
export type ViewTab = (typeof VIEW_TABS)[number];

/**
 * The tabs whose screens track 60 builds: the live monitor (F), the result with the award
 * decision (G, H) and the ledger (I). Their place in the strip and when each shows is decided
 * below; a tab is offered once its screen exists and its name is taken out of this list.
 */
export const TABS_TO_COME: readonly ViewTab[] = ['live', 'result', 'ledger'];

const BEING_SET_UP: readonly AuctionStatusName[] = ['DRAFT', 'SCHEDULED'];
/** The close produced a result, with or without a winner. A cancelled auction has none. */
const AFTER_THE_CLOSE: readonly AuctionStatusName[] = [
  'CLOSED',
  'AWARDED',
  'SETTLED',
  'FAILED',
  'UNFULFILLED',
];

interface TabRule {
  /** Whether an auction in this status has the part at all. */
  appliesTo: (status: AuctionStatusName) => boolean;
  /** The viewer needs every one of these. The backend leaves out a part the viewer may not read. */
  needs: readonly Permission[];
}

const inAnyStatus = () => true;
/** People take part from the publishing on. */
const oncePublished = (status: AuctionStatusName) => !BEING_SET_UP.includes(status);

const TAB_RULES: Record<ViewTab, TabRule> = {
  overview: { appliesTo: inAnyStatus, needs: [] },
  item: { appliesTo: inAnyStatus, needs: [P.auctionUnits.read] },
  rules: { appliesTo: inAnyStatus, needs: [P.auctionPolicies.read] },
  steps: { appliesTo: inAnyStatus, needs: [P.auctionWorkflow.read] },
  people: { appliesTo: oncePublished, needs: [P.participants.read] },
  live: { appliesTo: (status) => status === 'LIVE', needs: [P.offers.read] },
  result: { appliesTo: (status) => AFTER_THE_CLOSE.includes(status), needs: [P.offers.read] },
  ledger: { appliesTo: oncePublished, needs: [P.participants.read] },
  history: { appliesTo: inAnyStatus, needs: [P.auctions.audit] },
};

type AuctionOnView = Pick<Auction, 'status'>;

/** Every tab the auction has in its status and the viewer may read, in the strip's order. */
export function tabsOf(auction: AuctionOnView, viewer: Viewer): ViewTab[] {
  const status = statusNameOf(auction.status);
  return VIEW_TABS.filter((tab) => {
    const rule = TAB_RULES[tab];
    return rule.appliesTo(status) && rule.needs.every((permission) => viewer.can(permission));
  });
}

/** The tabs the strip shows: those of `tabsOf` whose screens exist. */
export function offeredTabs(auction: AuctionOnView, viewer: Viewer): ViewTab[] {
  return tabsOf(auction, viewer).filter((tab) => !TABS_TO_COME.includes(tab));
}

/**
 * The tab to open for what the address asks (`?tab=`): that tab when it is offered, else the
 * overview. A link to a tab the auction has left behind, or one the viewer may not read, opens
 * the view and not an empty page. An address that names a participant opens the participants,
 * whose detail it asks for: the links of the auctioneers' emails name no tab.
 */
export function openTab(
  asked: string | null,
  offered: readonly ViewTab[],
  namesParticipant = false,
): ViewTab {
  if (namesParticipant && offered.includes('people')) return 'people';
  return offered.find((tab) => tab === asked) ?? 'overview';
}

/**
 * Why the step an address leads to is not shown, for an address that names a participant; null
 * where the participants are shown. Being named an auctioneer gives no right, so an email's link
 * can reach someone who may not read the participants.
 */
export function whyNoLinkedStep(auction: AuctionOnView, viewer: Viewer): string | null {
  if (offeredTabs(auction, viewer).includes('people')) return null;
  if (!oncePublished(statusNameOf(auction.status))) {
    return 'This address leads to a participant’s step, but this auction has no participants: it is not published.';
  }
  return 'This address leads to a participant’s step. You don’t have the permission to read the participants of this auction.';
}

export interface HeaderCountdown {
  label: string;
  /** The instant counted down to, as the backend gave it. */
  to: string;
  /** Shown once the instant has passed and the status has not followed yet: a job moves it. */
  ended: string;
}

type AuctionWithItsTimes = Pick<Auction, 'status' | 'schedule' | 'closesAt'>;

/**
 * What the header counts down to: the start while people enter, the current close while offers
 * are taken (late offers move it), the decide-by time while the award waits. Null where nothing
 * is awaited, and where the backend names no time.
 */
export function countdownOf(auction: AuctionWithItsTimes): HeaderCountdown | null {
  const details = statusDetailsOf(auction.status);

  switch (details.status) {
    case 'PUBLISHED': {
      const start = auction.schedule?.startTime;
      return start ? { label: 'Starts in', to: start, ended: 'About to start' } : null;
    }
    case 'LIVE':
      return auction.closesAt
        ? { label: 'Closes in', to: auction.closesAt, ended: 'About to close' }
        : null;
    case 'CLOSED':
      return details.confirmationDueAt
        ? {
            label: 'Award to decide in',
            to: details.confirmationDueAt,
            ended: 'The time to decide is over',
          }
        : null;
    default:
      return null;
  }
}

/** The backend's name for its own jobs: the start, the close, the lapse of an award. */
const THE_PLATFORMS_JOBS = 'system';

/** Who set the status: a username, or "the platform" for one of its jobs. Null when nobody is named. */
export function whoChanged(status: Pick<AuctionStatus, 'changedBy'>): string | null {
  if (!status.changedBy) return null;
  return status.changedBy === THE_PLATFORMS_JOBS ? 'the platform' : status.changedBy;
}
