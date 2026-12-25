'use client';

/**
 * The lists the Basics screen offers that the backend answers as objects: currencies, time
 * zones, and the rounding modes of a currency. Each is read once for the session.
 */
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import {
  currencyChoicesOf,
  roundingChoicesOf,
  timeZoneChoicesOf,
  type CurrencyChoice,
  type RoundingChoice,
  type TimeZoneChoice,
} from '../_lib/wizard/lookups';
import { modelQueries } from './modelQueries';

const NONE: never[] = [];

export interface AuctionLookups {
  currencies: CurrencyChoice[];
  timeZones: TimeZoneChoice[];
  /** The rounding modes of the given currency. */
  roundingModes: RoundingChoice[];
  /** A list is still being read for the first time. */
  isPending: boolean;
  /** A list could not be read: the screen says so and offers `readAgain`. */
  failed: boolean;
  readAgain: () => void;
}

export function useAuctionLookups(currency: string): AuctionLookups {
  const currencies = useQuery(modelQueries.currencies());
  const timeZones = useQuery(modelQueries.timeZones());
  // No currency chosen yet: nothing to ask the rounding modes for.
  const roundingModes = useQuery({
    ...modelQueries.roundingModes(currency),
    enabled: currency !== '',
  });
  const reads = [currencies, timeZones, roundingModes];

  return {
    currencies: useMemo(() => currencyChoicesOf(currencies.data ?? NONE), [currencies.data]),
    timeZones: useMemo(() => timeZoneChoicesOf(timeZones.data ?? NONE), [timeZones.data]),
    roundingModes: useMemo(
      () => roundingChoicesOf(roundingModes.data ?? NONE),
      [roundingModes.data],
    ),
    isPending: reads.some((read) => read.isLoading),
    failed: reads.some((read) => read.isError),
    readAgain: () => {
      for (const read of reads) if (read.isError) void read.refetch();
    },
  };
}
