/**
 * What the Basics screen sends of a saved auction. The form is still the old wizard's
 * (`BasicsState`): T20-06 gives the screen its own form, and this its tags and start emails.
 */
import type { AuctionChange } from '@oxneer/api';

import { buildUnit } from './payload';
import type { BasicsState } from './types';

type SettingsChange = NonNullable<AuctionChange['settings']>;

/** An auction's texts, direction, access, settings and unit, as its `PATCH` takes them. */
function basicsOf(basics: BasicsState, unitId?: string): AuctionChange {
  const unit = buildUnit(basics, unitId);
  return {
    title: basics.title.trim(),
    description: basics.description.trim() || null,
    ...(basics.referenceId.trim() ? { referenceId: basics.referenceId.trim() } : {}),
    direction: basics.direction,
    accessibility: basics.accessibility,
    settings: {
      currency: basics.currencyUnit,
      timeZone: basics.timeZone,
      roundingMode: basics.roundingMode as SettingsChange['roundingMode'],
    },
    // The unit is sent whole. The old wizard builds the two kinds the backend takes here.
    ...(unit ? { unit: unit as AuctionChange['unit'] } : {}),
  };
}

/** The entries of `now` that differ from `before`. Both are plain data, so their JSON tells them apart. */
function changedEntries<Values extends object>(before: Values, now: Values): Partial<Values> {
  const changed = Object.entries(now).filter(
    ([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key as keyof Values]),
  );
  return Object.fromEntries(changed) as Partial<Values>;
}

function withoutSettings(change: AuctionChange): Omit<AuctionChange, 'settings'> {
  const rest = { ...change };
  delete rest.settings;
  return rest;
}

/**
 * What the person changed on the Basics screen since the form was filled, or null when nothing.
 * Only that is sent: a `PATCH` changes what it is sent, and a field a colleague saved meanwhile
 * must not be sent back as this form still shows it.
 */
export function basicsChangeSince(
  filled: BasicsState,
  now: BasicsState,
  unitId?: string,
): AuctionChange | null {
  const before = basicsOf(filled, unitId);
  const after = basicsOf(now, unitId);

  // Of the settings only those sent change, so they are compared one by one.
  const settings = changedEntries(before.settings ?? {}, after.settings ?? {});
  const change: AuctionChange = {
    ...changedEntries(withoutSettings(before), withoutSettings(after)),
    ...(Object.keys(settings).length > 0 ? { settings } : {}),
  };
  return Object.keys(change).length > 0 ? change : null;
}
