/** @jest-environment node */
import type { AuditChange } from '@oxneer/api';

import { formatDateTime } from '@/lib/format';

import { historyEntriesOf, type HistoryEntry, type HistoryLine } from '../history';
// What the backend answered for an auction that was renamed, given a soft close, published and
// cancelled, and for its terms step, its soft close policy and its unit.
import auction from './fixtures/history-auction.json';
import oldest from './fixtures/history-auction-oldest.json';
import policy from './fixtures/history-policy.json';
// The whole history of an auction that ran: scheduled, published, then started and ended by the platform.
import run from './fixtures/history-auction-run.json';
import step from './fixtures/history-step.json';
import unit from './fixtures/history-unit.json';

const ZONE = 'Asia/Kolkata';

function entriesOf(changes: unknown): HistoryEntry[] {
  return historyEntriesOf(changes as AuditChange[], ZONE);
}

/** A line as a reader sees it. */
function read(line: HistoryLine): string {
  switch (line.kind) {
    case 'created':
    case 'deleted':
      return line.label;
    case 'added':
      return `${line.label} + ${line.after}`;
    case 'removed':
      return `${line.label} - ${line.before}`;
    case 'set':
      return `${line.label} = ${line.after}`;
    case 'changed':
      return `${line.label}: ${line.before ?? 'nothing'} -> ${line.after ?? 'nothing'}`;
  }
}

function change(partial: Partial<AuditChange>): AuditChange {
  return {
    type: 'ValueChange',
    commitMetadata: {
      author: 'asha',
      commitDateInstant: '2026-12-01T10:15:00+05:30',
      id: { majorId: 1, minorId: 0 },
    },
    ...partial,
  };
}

describe('the history of an auction', () => {
  const entries = entriesOf(auction);

  it('is one entry for each save, the newest first, with who made it and when', () => {
    expect(entries).toHaveLength(4);
    expect(entries[0]).toMatchObject({
      at: '2026-12-26T13:46:09.853+05:30',
      author: expect.stringMatching(/^e2e_auctioneer\./),
      byThePlatform: false,
    });
    expect(new Set(entries.map((entry) => entry.key)).size).toBe(4);
  });

  it('says a cancellation as the new status with its cause and its reason, not with the status’ own "since" and "by"', () => {
    expect(entries[0]?.lines.map(read)).toEqual([
      'Status: Published -> Cancelled',
      'Status · Details · Cause: nothing -> Cancelled by the auctioneer',
      'Status · Details · Reason: nothing -> The listed item is no longer available',
    ]);
  });

  it('says of a publishing what it set beside the status, in the backend’s own words', () => {
    expect(entries[1]?.lines.map(read)).toEqual([
      'Settings · Entry close: nothing -> Nobody enters once the auction has started',
      'Status: Scheduled -> Published',
    ]);
  });

  it('names a policy that was added once, though the stage and the list of policies both changed', () => {
    expect(entries[2]?.lines.map(read)).toEqual(['Policies + Soft close policy']);
  });

  it('says a renamed title with both titles', () => {
    expect(entries[3]?.lines.map(read)).toEqual([
      expect.stringMatching(
        /^Title: Seeded SCHEDULED auction\.\w+ -> Renamed for the history \w+$/,
      ),
    ]);
  });
});

describe('the oldest page of an auction’s history', () => {
  const entries = entriesOf(oldest);
  const lines = entries.map((entry) => entry.lines.map(read));

  it('ends with the creation and the first value of each property, without the ids', () => {
    const created = lines.at(-1) ?? [];

    expect(created[0]).toBe('Created');
    expect(created).toEqual(
      expect.arrayContaining([
        'Type = Simple',
        expect.stringMatching(/^Title = Seeded SCHEDULED auction/),
        'Settings · Currency = INR',
        'Settings · Time zone = Asia/Kolkata',
        'Categories + Electronics',
        'Sub-categories + Mobile',
        'Direction = Forward/Ascending Price - Sell side',
        'Item = Single unit',
        'Status = Draft',
        'Stage 1 · Round plan = SINGLE',
      ]),
    );
    expect(created.filter((line) => /\bid\b/i.test(line))).toEqual([]);
  });
});

describe('the history of an auction that ran', () => {
  const entries = entriesOf(run);
  const lines = entries.map((entry) => entry.lines.map(read));

  it('says a schedule with its times in the auction’s zone', () => {
    const scheduled = lines.find((one) => one.includes('Status: Draft -> Scheduled')) ?? [];

    expect(scheduled).toEqual([
      'Status: Draft -> Scheduled',
      expect.stringMatching(
        /^Stage 1 · Schedule · Start time: nothing -> 26 Dec 2026, \d{1,2}:\d{2} PM IST$/,
      ),
      expect.stringMatching(/^Stage 1 · Schedule · End time: nothing -> 26 Dec 2026, /),
      'Stage 1 · Schedule · End mode: nothing -> Runs for a set time',
    ]);
  });

  it('names a step that was added by its kind, beside what the same save set', () => {
    expect(lines).toContainEqual([
      'Settings · Reminder leads · Pre auction: nothing -> 1 second',
      'Steps + Terms and conditions form step',
    ]);
  });

  it('says the offer rules by their labels and the policy they came with', () => {
    expect(lines).toContainEqual([
      'Stage 1 · Protocol · Mechanism: nothing -> Open offers, each beating the standing price',
      'Stage 1 · Protocol · Participant visibility: nothing -> Alias and avatar only',
      expect.stringMatching(/^Stage 1 · Protocol · Offer visibility: nothing -> Every participant/),
      'Policies + Price progression policy',
    ]);
  });

  it('marks the start and the end as the platform’s own doing', () => {
    const [ended, started] = entries;

    expect(ended).toMatchObject({ author: 'system', byThePlatform: true });
    expect(ended?.lines.map(read)).toEqual(['Status: Live -> Settled']);
    expect(started?.lines.map(read)).toEqual([
      'Status: Published -> Live',
      expect.stringMatching(/^Stage 1 · Started at: nothing -> 26 Dec 2026, /),
    ]);
    expect(entries.filter((entry) => entry.byThePlatform)).toHaveLength(2);
  });
});

describe('the history of a step, a policy and the unit', () => {
  it('a step: the terms as they were rewritten, then how it was created', () => {
    const [rewritten, created] = entriesOf(step).map((entry) => entry.lines.map(read));

    expect(rewritten).toEqual([
      'Terms text: Offer only what you will pay. -> Offer only what you will pay, and pay within three days.',
    ]);
    expect(created).toEqual(
      expect.arrayContaining([
        'Created',
        'Name = Terms and Conditions',
        'Phase = Pre Auction',
        'Mandatory = Yes',
      ]),
    );
  });

  it('a policy: a duration in words, a labelled value by its label', () => {
    const [created] = entriesOf(policy).map((entry) => entry.lines.map(read));

    expect(created).toEqual(
      expect.arrayContaining([
        'Created',
        'Reference = From Auction End Time',
        'Duration = 5 minutes',
        'Limit = 3',
      ]),
    );
  });

  it('the unit: its item by name and quantity, the price as it was entered', () => {
    const [created] = entriesOf(unit).map((entry) => entry.lines.map(read));

    expect(created).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^Item · Name = Phone for SCHEDULED lot/),
        'Item · Quantity = 1',
        'Opening price = 10000',
      ]),
    );
  });
});

describe('historyEntriesOf', () => {
  it('marks what the platform’s own jobs did', () => {
    const [started] = entriesOf([
      change({
        propertyName: 'status',
        left: { type: { PUBLISHED: 'Published' } },
        right: { type: { LIVE: 'Live' } },
        commitMetadata: {
          author: 'system',
          commitDateInstant: '2026-12-01T10:15:00+05:30',
          id: { majorId: 2, minorId: 0 },
        },
      }),
    ]);

    expect(started).toMatchObject({ author: 'system', byThePlatform: true });
  });

  it('says a removed policy and a deleted record', () => {
    const [entry] = entriesOf([
      change({
        type: 'ListChange',
        propertyName: 'stagePolicies',
        left: [{ cdoId: 'p1', typeName: 'SOFT_CLOSE_POLICY' }],
        right: [],
      }),
      change({ type: 'ObjectRemoved' }),
    ]);

    expect(entry?.lines.map(read)).toEqual(['Policies - Soft close policy', 'Deleted']);
  });

  it('says added and removed values of a plain list, and a date in the zone', () => {
    const at = '2026-12-05T18:30:00+05:30';
    const [entry] = entriesOf([
      change({
        type: 'ListChange',
        propertyName: 'tags',
        left: ['old', 'kept'],
        right: ['kept', 'new'],
      }),
      change({ propertyName: 'publishedAt', left: null, right: at }),
    ]);

    expect(entry?.lines.map(read)).toEqual([
      'Tags - old',
      'Tags + new',
      `Published at: nothing -> ${formatDateTime(at, ZONE)}`,
    ]);
  });

  it('keeps a change it cannot word: the property is named', () => {
    const [entry] = entriesOf([
      change({ type: 'MapChange', propertyName: 'answers', left: undefined, right: undefined }),
      change({
        type: 'ListChange',
        propertyName: 'stages',
        left: [{ number: 1, policyIds: ['a'] }],
        right: [{ number: 1, policyIds: ['a', 'b'] }],
      }),
    ]);

    expect(entry?.lines.map(read)).toEqual([
      'Answers: nothing -> nothing',
      'Stage: nothing -> nothing',
    ]);
  });

  it('keeps a change it cannot word beside one it can: only a stage is said by its policies', () => {
    const [entry] = entriesOf([
      change({ propertyName: 'title', left: 'Old title', right: 'New title' }),
      change({ type: 'MapChange', propertyName: 'answers', left: undefined, right: undefined }),
    ]);

    expect(entry?.lines.map(read)).toEqual([
      'Title: Old title -> New title',
      'Answers: nothing -> nothing',
    ]);
  });

  it('shows a change once when a later page of the history repeats it', () => {
    const renamed = change({ propertyName: 'title', left: 'Old title', right: 'New title' });

    const [entry] = entriesOf([renamed, { ...renamed }]);

    expect(entry?.lines.map(read)).toEqual(['Title: Old title -> New title']);
  });

  it('has nothing for no changes', () => {
    expect(entriesOf([])).toEqual([]);
  });
});
