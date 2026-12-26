/**
 * What the tabs "Item and price", "Rules" and "Dates and steps" say of an auction's setup
 * (ui-status C.4; setup.md, "Screen 6: Review and publish (the setup summary)"). Every sentence
 * is the platform's: the setup summary's points and, read with its evaluations, the full words of
 * each rule and step. This file only decides which tab and section a sentence stands in.
 */
import type { AuctionSetupSummary, SetupStepSummary } from '@oxneer/api';

import { describedPolicy, describedStep } from '../../../_lib/wizard/described';
import { SETUP_STEP_NAMES } from '../../../_lib/wizard/steps';

export type SetupTab = 'item' | 'rules' | 'steps';

export interface SetupEntry {
  key: string;
  /** The name a rule or a step has in the setup ("Terms and Conditions"). A sentence has none. */
  name: string | null;
  /** Of a step: whether it must be done. */
  tag: 'Mandatory' | 'Optional' | null;
  /** What it does in this auction, in one line. */
  line: string | null;
  /** What it means, in full. */
  text: string | null;
  /** What the platform says besides: when a price rule applies, a payment's heads, a deadline. */
  notes: string[];
  /** Words the auctioneer wrote for the participants: the terms to accept. */
  quote: string | null;
  /** The price rule policies of a price progression policy, in their order. */
  parts: SetupEntry[];
}

export interface SetupSection {
  key: string;
  title: string;
  entries: SetupEntry[];
}

type Screen = (typeof SETUP_STEP_NAMES)[number];
type Kind = 'SETTING' | 'POLICY' | 'STEP';
type SetupPoint = NonNullable<SetupStepSummary['points']>[number];
type SetupEvaluation = NonNullable<SetupStepSummary['evaluations']>[number];

interface Place {
  tab: SetupTab;
  section: string;
}

const SECTION_TITLES: Record<string, string> = {
  basics: 'Basics',
  reserve: 'Reserve price',
  'offer-rules': 'Offer rules',
  closing: 'Closing',
  participation: 'Participation',
  award: 'Award',
  dates: 'Dates',
  before: 'Before the auction',
  after: 'After the auction',
};

/** The sections of each tab, in the order they are shown. */
const SECTIONS_OF: Record<SetupTab, readonly string[]> = {
  item: ['basics', 'reserve'],
  rules: ['offer-rules', 'closing', 'participation', 'award'],
  steps: ['dates', 'before', 'after'],
};

const RULES = (section: string): Place => ({ tab: 'rules', section });
const STEPS = (section: string): Place => ({ tab: 'steps', section });

/**
 * Where what a setup screen holds is shown. The summary follows the five screens of the setup;
 * the view sorts by what a reader looks for: the item, the rules that apply by themselves, and
 * what happens when with what people have to do.
 */
const PLACE_OF: Record<Screen, Record<Kind, Place>> = {
  BASICS_AND_UNIT: {
    SETTING: { tab: 'item', section: 'basics' },
    // The one policy of this screen is the reserve price.
    POLICY: { tab: 'item', section: 'reserve' },
    STEP: { tab: 'item', section: 'basics' },
  },
  OFFER_RULES: {
    SETTING: RULES('offer-rules'),
    POLICY: RULES('offer-rules'),
    STEP: RULES('offer-rules'),
  },
  SCHEDULE_AND_CLOSING: {
    SETTING: STEPS('dates'),
    POLICY: RULES('closing'),
    STEP: STEPS('dates'),
  },
  PARTICIPATION: {
    SETTING: STEPS('before'),
    POLICY: RULES('participation'),
    STEP: STEPS('before'),
  },
  AWARD: {
    SETTING: STEPS('after'),
    POLICY: RULES('award'),
    STEP: STEPS('after'),
  },
};

function textOf(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

function kindOf(one: { kind?: Kind | null }): Kind {
  return one.kind ?? 'SETTING';
}

const NOTHING_MORE = { name: null, tag: null, text: null, notes: [], quote: null, parts: [] };

function entryOfPoint(point: SetupPoint, key: string): SetupEntry | null {
  const line = textOf(point.text);
  return line ? { ...NOTHING_MORE, key, line } : null;
}

interface Subject {
  name?: unknown;
  mandatory?: unknown;
  order?: unknown;
}

function subjectOf(evaluation: SetupEvaluation): Subject {
  const subject = evaluation.evaluation?.subject;
  return typeof subject === 'object' && subject !== null ? (subject as Subject) : {};
}

function tagOf(evaluation: SetupEvaluation): SetupEntry['tag'] {
  if (evaluation.kind !== 'STEP') return null;
  const { mandatory } = subjectOf(evaluation);
  if (typeof mandatory !== 'boolean') return null;
  return mandatory ? 'Mandatory' : 'Optional';
}

function orderOf(evaluation: SetupEvaluation): number {
  const { order } = subjectOf(evaluation);
  return typeof order === 'number' ? order : 0;
}

function entryOfEvaluation(
  one: SetupEvaluation,
  key: string,
  children: readonly SetupEvaluation[],
): SetupEntry | null {
  const evaluation = one.evaluation ?? null;
  const details = evaluation?.details ?? {};
  const isStep = one.kind === 'STEP';
  const described = isStep ? describedStep(evaluation) : describedPolicy(evaluation);
  const name = textOf(subjectOf(one).name);
  if (!described && !name) return null;

  const parts = [...children]
    .sort((first, second) => orderOf(first) - orderOf(second))
    .flatMap((child, index) => entryOfEvaluation(child, child.id ?? `${key}-${index}`, []) ?? []);
  // A price progression policy only says "see each price rule policy": they stand right under it.
  const saysItself = parts.length === 0;
  const line = described?.line ?? null;
  const window = isStep ? null : textOf(details.timeWindowDescription);

  return {
    key,
    name,
    tag: tagOf(one),
    // A step's line is often just its name again.
    line: saysItself && line !== name ? line : null,
    text: saysItself ? (described?.text ?? null) : null,
    notes: [...(described?.notes ?? []), ...(window ? [window] : [])],
    quote: isStep ? textOf(details.tnc) : null,
    parts,
  };
}

interface Placed {
  place: Place;
  entry: SetupEntry;
  /** Settings first, then what is set up in full words, then what is not set up. */
  rank: 0 | 1 | 2;
}

function placedOf(screen: Screen, step: SetupStepSummary): Placed[] {
  const placed: Placed[] = [];

  (step.points ?? []).forEach((point, index) => {
    const kind = kindOf(point);
    const entry = entryOfPoint(point, `${screen}-${point.type ?? kind}-${index}`);
    if (entry)
      placed.push({ place: PLACE_OF[screen][kind], entry, rank: kind === 'SETTING' ? 0 : 2 });
  });

  const evaluations = step.evaluations ?? [];
  evaluations.forEach((one, index) => {
    if (one.parentId) return;
    const children = evaluations.filter((child) => one.id && child.parentId === one.id);
    const entry = entryOfEvaluation(one, one.id ?? `${screen}-${one.type}-${index}`, children);
    if (entry) placed.push({ place: PLACE_OF[screen][kindOf(one)], entry, rank: 1 });
  });

  return placed;
}

/**
 * The sections of one tab with what the summary says in each, empty ones left out. Read the
 * summary with its evaluations: without them a rule or a step that is set up is one sentence.
 */
export function setupSectionsOf(summary: AuctionSetupSummary, tab: SetupTab): SetupSection[] {
  const placed = SETUP_STEP_NAMES.flatMap((screen) => {
    const step = summary.steps?.[screen];
    return step ? placedOf(screen, step) : [];
  });

  return SECTIONS_OF[tab].flatMap((section) => {
    const entries = placed
      .filter((one) => one.place.tab === tab && one.place.section === section)
      // A stable sort: within a rank the summary's own order stays.
      .sort((first, second) => first.rank - second.rank)
      .map((one) => one.entry);
    return entries.length > 0
      ? [{ key: section, title: SECTION_TITLES[section] ?? section, entries }]
      : [];
  });
}

/** What still blocks the publishing, in the platform's sentences, screen by screen. */
export function missingOf(summary: AuctionSetupSummary): string[] {
  return SETUP_STEP_NAMES.flatMap((screen) =>
    (summary.steps?.[screen]?.missing ?? []).flatMap((finding) => textOf(finding.message) ?? []),
  );
}
