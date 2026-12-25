import { nameOf, type Auction, type AuctionPolicy, type AuctionUnit } from '@oxneer/api';
import type { AuctionVM, PolicyItemRQ } from '@oxneer/api/legacy';
import { resolveStr } from '@/components/common/admin/format';
import { statusNameOf } from '@/lib/auction/status';
import { durationToSeconds } from '@/lib/format/duration';
import type { OfferState, PriceWindow, ScheduleState, WizardState } from './types';
import { initialWizardState } from './types';
import { dateToZonedInput } from './zonedTime';
import { auctioneersOf } from './auctioneers';
import { unitBasicsOf } from './unit';
import { startEmailOf } from './basics';
import { reserveBasicsOf, reservePolicyAmong } from './reserve';
import { subCategoriesOf } from './subCategories';

export interface EditWizardSnapshot {
  state: WizardState;
  unitId?: string;
  auctionType: string;
  status: string;
  /** Raw ISO start time, kept for the invitation workspace. */
  startTime: string;
  /** The new wizard only understands atomic units. Older multi-unit auctions
   *  are still shown, but callers must keep their original unit type when
   *  saving so a round-trip cannot silently turn them into a Bundle. */
  unitSupported: boolean;
  rawUnitType: string;
}

function parseDate(value?: string): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function durationParts(value?: string): { days: string; hours: string; minutes: string } {
  const days = Number(value?.match(/(\d+)D/)?.[1] ?? 0);
  const rawHours = Number(value?.match(/(\d+)H/)?.[1] ?? 0);
  const minutes = Number(value?.match(/(\d+)M/)?.[1] ?? 0);
  return {
    days: String(days + Math.floor(rawHours / 24)),
    hours: String(rawHours % 24),
    minutes: String(minutes),
  };
}

function policyType(policy: PolicyItemRQ): string {
  return resolveStr(policy.type);
}

function mapWindows(policies: PolicyItemRQ[]): PriceWindow[] {
  const wrapper = policies.find((policy) => policyType(policy) === 'PRICE_PROGRESSION_POLICY');
  if (!wrapper?.policies?.length) return [];

  return wrapper.policies.map((policy, index) => {
    const type = policyType(policy);
    const mappedType: PriceWindow['type'] = type.includes('CLOCK')
      ? 'CLOCK'
      : type.includes('FIXED_PERCENTAGE')
        ? 'PERCENT'
        : type.includes('PERCENTAGE_RANGE')
          ? 'RANGE'
          : 'STEP';
    const everyMinutes = durationParts(policy.duration);
    return {
      id: policy.id ?? `window-${index + 1}`,
      type: mappedType,
      duration: policy.windowDuration ?? 'PT0S',
      // Range windows store their band as min/max.
      value: String(policy.value ?? policy.min ?? ''),
      maxValue: String(policy.max ?? policy.maxValue ?? ''),
      steps: policy.steps ?? [],
      clockEveryMinutes:
        mappedType === 'CLOCK'
          ? String(
              Number(everyMinutes.days) * 1440 +
                Number(everyMinutes.hours) * 60 +
                Number(everyMinutes.minutes) || 1,
            )
          : '2',
      clockStopAt: policy.thresholdPrice !== undefined ? String(policy.thresholdPrice) : '',
      // What a clock rule moves by and its tick as the backend holds them: the summary says "2% / 30 s".
      ...(mappedType === 'CLOCK' && policy.duration
        ? {
            clockBasis:
              resolveStr(policy.basis) === 'PERCENTAGE_BASED'
                ? ('PERCENTAGE_BASED' as const)
                : ('AMOUNT_BASED' as const),
            clockTick: policy.duration,
          }
        : {}),
    };
  });
}

function tieChoice(policies: PolicyItemRQ[]): WizardState['award']['ties'] {
  const tie = policies.find((policy) => policyType(policy).includes('TIE_BREAKING'));
  const type = tie ? policyType(tie) : '';
  if (type.startsWith('RANDOM')) return 'RANDOM';
  if (type.startsWith('COMPETE')) return 'REBID';
  return 'EARLIEST';
}

/** The wizard's word for each mechanism of the backend. */
const MECHANISM_CHOICE: Record<string, OfferState['mechanism']> = {
  OPEN: 'OPEN',
  CLOCKED: 'CLOCK',
  SEALED: 'SEALED',
};

function offerVisibilityChoice(value: string): OfferState['offerVisibility'] {
  if (value === 'RANK') return 'RANK';
  if (value === 'FULL') return 'FULL';
  return 'NOTHING';
}

function participantVisibilityChoice(value: string): OfferState['participantVisibility'] {
  if (value === 'PUBLIC') return 'REAL';
  if (value === 'HIDDEN') return 'HIDDEN';
  return 'ALIAS';
}

function mapSchedule(
  auction: AuctionVM,
  policies: PolicyItemRQ[],
  timeZone: string,
): Pick<WizardState, 'schedule'>['schedule'] {
  const rawStart = auction.schedule?.startTime ?? auction.startTime;
  const rawEnd = auction.schedule?.endTime ?? auction.endTime;
  const start = parseDate(rawStart);
  const end = parseDate(rawEnd);
  const fallback = initialWizardState.schedule;
  // Inputs show wall-clock time in the auction's own time zone.
  const show = (date: Date) => dateToZonedInput(date, timeZone);

  const totalMinutes =
    start && end ? Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000)) : 0;

  // Saved as SOFT_CLOSE_POLICY; older auctions have EXTENSION_POLICY.
  const extension = policies.find((policy) => {
    const type = policyType(policy);
    return type.includes('SOFT_CLOSE') || type.includes('EXTENSION');
  });
  // A length can be written with hours (`PT1H30M`): all of it counts, not its minutes alone.
  const extensionSeconds = extension?.duration ? durationToSeconds(extension.duration) : 0;
  const extensionMinutes =
    extensionSeconds > 0 ? String(Math.round(extensionSeconds / 60)) : undefined;
  const endMode = resolveStr(auction.schedule?.endMode);

  return {
    startTime: start ? show(start) : fallback.startTime,
    endMode: endMode === 'DURATION' ? 'DURATION' : end ? 'FIXED' : 'DURATION',
    durationHours:
      totalMinutes > 0 ? String(Math.floor(totalMinutes / 60)) : fallback.durationHours,
    durationMinutes: totalMinutes > 0 ? String(totalMinutes % 60) : fallback.durationMinutes,
    endTime: end ? show(end) : fallback.endTime,
    softCloseEnabled: Boolean(extension),
    extendMinutes: extensionMinutes ?? fallback.extendMinutes,
    extensionReference:
      resolveStr(extension?.reference) === 'FROM_LATEST_OFFER_TIME'
        ? 'FROM_LATEST_OFFER_TIME'
        : 'FROM_AUCTION_END_TIME',
    limitEnabled: Boolean(extension && (extension.limit ?? 0) > 0),
    extensionLimit: String(extension?.limit ?? fallback.extensionLimit),
  };
}

/**
 * The schedule and the minimum of participants in the old wizard's shapes, for the two places
 * of the setup that still read them: the time track of the price rules and the invitations.
 * An auction that is not scheduled has no start and no close here: the old mapping fills in
 * the times a new auction is offered, and shown beside saved rules they would look saved too.
 */
export function savedShapesOf(auction: Auction) {
  const policies = (auction.policies ?? []) as unknown as PolicyItemRQ[];
  const { state } = mapAuctionToWizardState(auction as unknown as AuctionVM, policies);
  const schedule: ScheduleState = auction.schedule
    ? state.schedule
    : { ...state.schedule, startTime: '', endTime: '' };
  return { schedule, participation: state.participation, startTime: schedule.startTime };
}

/** Maps a saved auction and its policies back into the shared seven-step
 *  wizard state. This is the bridge that lets the edit route render the exact
 *  same step components as the create route, until each screen reads the
 *  auction itself (T20-06 onwards).
 *
 *  The parameters keep the old client's types, which the auction view still
 *  passes. What the backend answers is the current API's auction either way,
 *  so its settings, protocol and status are read from it as that. */
export function mapAuctionToWizardState(
  auction: AuctionVM,
  policies: PolicyItemRQ[],
): EditWizardSnapshot {
  const saved = auction as unknown as Auction;
  const auctionType = resolveStr(auction.type);
  const unit = auction.unit ?? auction.units?.[0];
  const rawUnitType = resolveStr(unit?.type);
  const unitSupported = !rawUnitType || rawUnitType === 'SINGLE_UNIT' || rawUnitType === 'BUNDLE';

  const minimum = policies.find(
    (policy) => policyType(policy) === 'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY',
  );
  const minimumParts = durationParts(minimum?.preStartValidationDuration);
  // The old client's type for what is the current API's policy.
  const reserve = reservePolicyAmong(policies as unknown as AuctionPolicy[]);

  const winner = policies.find(
    (policy) =>
      policyType(policy).includes('WINNER_DETERMINATION') &&
      !policyType(policy).includes('WINNER_PRICE'),
  );
  const winnerPrice = policies.find((policy) =>
    policyType(policy).includes('WINNER_PRICE_DETERMINATION'),
  );

  const status = statusNameOf(saved.status);
  const windows = mapWindows(policies);
  // How offers are made is the protocol's. Before the offer rules are saved there is none.
  const protocol = saved.protocol;
  const mechanism = protocol
    ? (MECHANISM_CHOICE[nameOf(protocol.mechanism)] ?? initialWizardState.offer.mechanism)
    : initialWizardState.offer.mechanism;
  const clock = mechanism === 'CLOCK';
  const settings = saved.settings;
  const timeZone = settings?.timeZone || initialWizardState.basics.timeZone;
  const rawStart = auction.schedule?.startTime ?? auction.startTime ?? '';
  const unitBasics = unitBasicsOf(saved.unit as AuctionUnit | null | undefined);
  const direction = resolveStr(auction.direction) === 'REVERSE' ? 'REVERSE' : 'FORWARD';

  const state: WizardState = {
    basics: {
      ...initialWizardState.basics,
      direction,
      accessibility: resolveStr(auction.accessibility) === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      title: auction.title ?? '',
      description: auction.description ?? '',
      referenceId: auction.referenceId ?? '',
      currencyUnit: settings?.currency || initialWizardState.basics.currencyUnit,
      timeZone,
      roundingMode: settings?.roundingMode || initialWizardState.basics.roundingMode,
      ...startEmailOf(settings?.startEmailLead),
      tags: (saved.tags ?? []).flatMap((tag) => tag ?? []),
      auctioneers: auctioneersOf(saved),
      subCategories: subCategoriesOf(saved),
      // Saved as a margin on the opening price; the form shows the price itself.
      ...reserveBasicsOf(reserve, unitBasics.openingPrice, direction),
      ...unitBasics,
    },
    offer: {
      ...initialWizardState.offer,
      mechanism,
      windows: clock ? initialWizardState.offer.windows : windows,
      clockWindows: clock && windows.length ? windows : initialWizardState.offer.clockWindows,
      offerVisibility: protocol
        ? offerVisibilityChoice(nameOf(protocol.offerVisibility))
        : initialWizardState.offer.offerVisibility,
      participantVisibility: protocol
        ? participantVisibilityChoice(nameOf(protocol.participantVisibility))
        : initialWizardState.offer.participantVisibility,
    },
    schedule: mapSchedule(auction, policies, timeZone),
    participation: {
      ...initialWizardState.participation,
      minimumEnabled: Boolean(minimum),
      minimumCount: String(minimum?.count ?? initialWizardState.participation.minimumCount),
      checkDays: minimum ? minimumParts.days : initialWizardState.participation.checkDays,
      checkHours: minimum ? minimumParts.hours : initialWizardState.participation.checkHours,
      checkMinutes: minimum ? minimumParts.minutes : initialWizardState.participation.checkMinutes,
    },
    award: {
      ...initialWizardState.award,
      winnerType: winner ? policyType(winner) : initialWizardState.award.winnerType,
      winnerKth: String(winner?.kth ?? initialWizardState.award.winnerKth),
      winnerPriceType: winnerPrice
        ? policyType(winnerPrice)
        : initialWizardState.award.winnerPriceType,
      winnerPriceKth: String(winnerPrice?.kth ?? initialWizardState.award.winnerPriceKth),
      ties: tieChoice(policies),
    },
  };

  return {
    state,
    unitId: unit?.id,
    auctionType,
    status,
    startTime: rawStart,
    unitSupported,
    rawUnitType,
  };
}
