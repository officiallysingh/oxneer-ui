/** @jest-environment node */
import type { AuctionSetupSummary } from '@oxneer/api';

import { missingOf, setupSectionsOf, type SetupEntry, type SetupSection } from '../setup-tabs';
// The setup summaries the backend answered for an open, a sealed and a clock auction.
import clock from './fixtures/setup-summary-clock.json';
import open from './fixtures/setup-summary-open.json';
import sealed from './fixtures/setup-summary-sealed.json';

const OPEN = open as unknown as AuctionSetupSummary;
const SEALED = sealed as unknown as AuctionSetupSummary;
const CLOCK = clock as unknown as AuctionSetupSummary;

function section(sections: SetupSection[], key: string): SetupSection {
  const found = sections.find((one) => one.key === key);
  if (!found) throw new Error(`No section "${key}" among ${sections.map((one) => one.key)}.`);
  return found;
}

/** What a section says, entry by entry: its name where it has one, else its sentence. */
function said(entries: SetupEntry[]): (string | null)[] {
  return entries.map((entry) => entry.name ?? entry.line);
}

describe('the "Item and price" tab', () => {
  it('holds the basics in the platform’s sentences, and the reserve price by itself', () => {
    const sections = setupSectionsOf(OPEN, 'item');

    expect(sections.map((one) => [one.key, one.title])).toEqual([
      ['basics', 'Basics'],
      ['reserve', 'Reserve price'],
    ]);
    expect(said(section(sections, 'basics').entries)).toEqual([
      'Forward auction, selling',
      'Open to everyone',
      expect.stringMatching(/^Single unit: Phone for PUBLISHED lot\.\w+, opening price ₹10,000$/),
      expect.stringMatching(/^Told by email of what waits for a decision: /),
    ]);
    expect(said(section(sections, 'reserve').entries)).toEqual(['No reserve price']);
  });

  it('has no reserve price section where the summary names none (a first acceptance clock)', () => {
    expect(setupSectionsOf(CLOCK, 'item').map((one) => one.key)).toEqual(['basics']);
  });
});

describe('the "Rules" tab', () => {
  it('of an open auction: how offers are made, each price rule policy under its price progression policy, and the rules of the other screens', () => {
    const sections = setupSectionsOf(OPEN, 'rules');

    expect(sections.map((one) => [one.key, one.title])).toEqual([
      ['offer-rules', 'Offer rules'],
      ['closing', 'Closing'],
      ['participation', 'Participation'],
      ['award', 'Award'],
    ]);

    const offerRules = section(sections, 'offer-rules').entries;
    expect(said(offerRules)).toEqual([
      'Open bids, each must beat the standing price',
      'Participants see each other only by alias',
      "Participants see each other's best bid with its rank, afterwards the winning price and the winner",
      'Price progression policy',
    ]);
    const progression = offerRules.at(-1)!;
    // Its own words only point at its price rule policies, which stand right under it.
    expect(progression).toMatchObject({ line: null, text: null });
    expect(progression.parts).toEqual([
      {
        key: expect.any(String),
        name: 'Steps',
        tag: null,
        line: 'Bids are increased by selected multiplier from 1,2,5 where 1 step = ₹100.',
        text: expect.stringMatching(/^For example if Standing Price is ₹10000/),
        notes: [expect.stringMatching(/^Applicable from .* till .*$/)],
        quote: null,
        parts: [],
      },
    ]);

    expect(said(section(sections, 'closing').entries)).toEqual(['No soft close']);
    expect(said(section(sections, 'participation').entries)).toEqual([
      'No minimum number of participants',
    ]);
    // What is set up comes before what is not.
    expect(said(section(sections, 'award').entries)).toEqual([
      'Winner Determination Policy',
      'The winner is awarded at the close, without a confirmation',
    ]);
    expect(section(sections, 'award').entries[0]).toMatchObject({
      line: 'Highest Bid wins and pays its own price',
      text: 'The highest Bid wins. The winner pays the price of the highest Bid',
    });
  });

  it('of a sealed auction: the sealed offer policy in the platform’s words', () => {
    const offerRules = section(setupSectionsOf(SEALED, 'rules'), 'offer-rules').entries;

    expect(said(offerRules)).toEqual([
      'Sealed bids, opened together at the end',
      'Participants do not see each other',
      'Participants see no other bids; once they are opened, their own rank, never the winning price',
      'Sealed Offer Policy',
    ]);
    expect(offerRules.at(-1)).toMatchObject({
      line: 'One sealed Bid per bidder, at or above ₹10000. It may be replaced once, by a higher Bid',
      parts: [],
    });
  });

  it('of a clock auction: both sentences of the mechanism and the clock’s rules', () => {
    const offerRules = section(setupSectionsOf(CLOCK, 'rules'), 'offer-rules').entries;

    expect(said(offerRules).slice(0, 2)).toEqual([
      'The price falls on a clock, and the first bidder to accept it wins',
      'The price holds at the floor until the scheduled end',
    ]);
    const clockPolicy = offerRules.at(-1)!;
    expect(clockPolicy.name).toBe('Clock');
    expect(clockPolicy.parts).toMatchObject([
      {
        name: 'Clock rule 1',
        line: 'Price decreases by ₹500 every 10 Minutes until the Floor price of ₹5000 is reached.',
        notes: ['Timelines would be evaluated once Auction is Scheduled'],
      },
    ]);
  });
});

describe('the "Dates and steps" tab', () => {
  it('holds the dates, then the steps before and after the auction with what goes with them', () => {
    const sections = setupSectionsOf(OPEN, 'steps');

    expect(sections.map((one) => [one.key, one.title])).toEqual([
      ['dates', 'Dates'],
      ['before', 'Before the auction'],
      ['after', 'After the auction'],
    ]);
    expect(said(section(sections, 'dates').entries)).toEqual([
      expect.stringMatching(/^Starts /),
      expect.stringMatching(/^Runs for 1 Hour, until /),
    ]);

    const before = section(sections, 'before').entries;
    expect(said(before)).toEqual([
      'Nobody enters once the auction has started',
      'Terms and Conditions',
    ]);
    expect(before[1]).toMatchObject({
      tag: 'Mandatory',
      line: null,
      text: 'Participants are required to accept the Terms and Conditions to join the Auction',
      notes: [expect.stringMatching(/^Accept the terms anytime on or before Auction start time/)],
      quote: 'Offer only what you will pay.',
    });
    expect(said(section(sections, 'after').entries)).toEqual([
      'The price is collected outside the platform',
    ]);
  });

  it('of an auction without dates and steps says only what the summary says', () => {
    const sections = setupSectionsOf(SEALED, 'steps');

    expect(sections.map((one) => one.key)).toEqual(['before', 'after']);
    expect(said(section(sections, 'before').entries)).toEqual(['Participants join directly']);
  });
});

describe('setupSectionsOf', () => {
  it('has nothing for a summary without steps', () => {
    expect(setupSectionsOf({}, 'rules')).toEqual([]);
  });

  it('gives every entry of a tab a key of its own', () => {
    for (const summary of [OPEN, SEALED, CLOCK]) {
      for (const tab of ['item', 'rules', 'steps'] as const) {
        const keys = setupSectionsOf(summary, tab).flatMap((one) =>
          one.entries.flatMap((entry) => [entry.key, ...entry.parts.map((part) => part.key)]),
        );
        expect(new Set(keys).size).toBe(keys.length);
      }
    }
  });
});

describe('missingOf', () => {
  it('lists what blocks the publishing, in the platform’s sentences', () => {
    expect(missingOf(SEALED)).toEqual([
      'Set when the auction starts and ends',
      'Offers can tie in this auction: choose how a tie is broken',
    ]);
    expect(missingOf(OPEN)).toEqual([]);
  });
});
