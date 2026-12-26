import type { Auction, AuctionUnit } from '@oxneer/api';

import { resolveStr } from '@/components/common/admin/format';

import { auctioneersOf } from './auctioneers';
import { startEmailOf } from './basics';
import { reserveBasicsOf, reservePolicyAmong } from './reserve';
import { savedSoftCloseOf } from './schedule';
import { subCategoriesOf } from './subCategories';
import { initialWizardState, type BasicsState, type ScheduleState } from './types';
import { unitBasicsOf } from './unit';
import { dateToZonedInput } from './zonedTime';

const MINUTE = 60_000;

/** The Basics form of a saved auction, and what its unit is. */
export interface SavedBasics {
  basics: BasicsState;
  /**
   * The wizard only understands a single unit and a bundle. Another kind is still shown, and
   * its own type is sent back on a save, so that a save cannot turn it into a bundle.
   */
  unit: { rawType: string; supported: boolean };
}

/** A saved auction as the Basics form holds it. What the auction does not say is a new auction's value. */
export function savedBasicsOf(auction: Auction): SavedBasics {
  const fresh = initialWizardState.basics;
  const { settings } = auction;
  const rawUnitType = resolveStr(auction.unit?.type);
  const unitBasics = unitBasicsOf(auction.unit as AuctionUnit | null | undefined);
  const direction = resolveStr(auction.direction) === 'REVERSE' ? 'REVERSE' : 'FORWARD';

  return {
    basics: {
      ...fresh,
      direction,
      accessibility: resolveStr(auction.accessibility) === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      title: auction.title ?? '',
      description: auction.description ?? '',
      referenceId: auction.referenceId ?? '',
      currencyUnit: settings?.currency || fresh.currencyUnit,
      timeZone: settings?.timeZone || fresh.timeZone,
      roundingMode: settings?.roundingMode || fresh.roundingMode,
      ...startEmailOf(settings?.startEmailLead),
      tags: (auction.tags ?? []).flatMap((tag) => tag ?? []),
      auctioneers: auctioneersOf(auction),
      subCategories: subCategoriesOf(auction),
      // Saved as a margin on the opening price; the form shows the price itself.
      ...reserveBasicsOf(reservePolicyAmong(auction.policies), unitBasics.openingPrice, direction),
      ...unitBasics,
    },
    unit: {
      rawType: rawUnitType,
      supported: !rawUnitType || rawUnitType === 'SINGLE_UNIT' || rawUnitType === 'BUNDLE',
    },
  };
}

/** The soft close among the auction's policies, in the time track's words. */
function softCloseShapeOf(
  auction: Auction,
): Pick<
  ScheduleState,
  'softCloseEnabled' | 'extendMinutes' | 'extensionReference' | 'limitEnabled' | 'extensionLimit'
> {
  const fresh = initialWizardState.schedule;
  const softClose = savedSoftCloseOf(auction);
  if (!softClose) {
    return {
      softCloseEnabled: false,
      extendMinutes: fresh.extendMinutes,
      extensionReference: 'FROM_AUCTION_END_TIME',
      limitEnabled: false,
      extensionLimit: fresh.extensionLimit,
    };
  }
  return {
    softCloseEnabled: true,
    extendMinutes:
      softClose.minutes > 0 ? String(Math.round(softClose.minutes)) : fresh.extendMinutes,
    extensionReference: softClose.reference,
    limitEnabled: softClose.limit !== null,
    extensionLimit: String(softClose.limit ?? 0),
  };
}

/**
 * The saved schedule in the shape the time track of the price rules reads. An auction that is
 * not scheduled has no start and no close here: a time made up for it would stand beside the
 * saved rules and look saved too.
 */
export function savedScheduleOf(auction: Auction): ScheduleState {
  const fresh = initialWizardState.schedule;
  const softClose = softCloseShapeOf(auction);
  const { schedule } = auction;
  if (!schedule) return { ...fresh, ...softClose, startTime: '', endTime: '' };

  const zone = auction.settings?.timeZone || initialWizardState.basics.timeZone;
  const start = new Date(schedule.startTime);
  const end = new Date(schedule.endTime);
  const minutes = Math.max(0, Math.round((end.getTime() - start.getTime()) / MINUTE));

  return {
    ...softClose,
    startTime: dateToZonedInput(start, zone),
    endMode: resolveStr(schedule.endMode) === 'DURATION' ? 'DURATION' : 'FIXED',
    durationHours: minutes > 0 ? String(Math.floor(minutes / 60)) : fresh.durationHours,
    durationMinutes: minutes > 0 ? String(minutes % 60) : fresh.durationMinutes,
    endTime: dateToZonedInput(end, zone),
  };
}
