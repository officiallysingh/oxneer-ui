/**
 * A definition while it is edited. The editor holds every number as the text that was typed and
 * gives each property, rule, option and attribute a key of its own, so that a row keeps its
 * state when another one moves.
 *
 * The draft has the shape of the request (`validators`, `properties`, `items`), so that the place
 * the backend names in a refusal (`properties[1].validators[0].min`) is the same place here.
 */
import {
  nameOf,
  type DataTypeName,
  type ItemDefinition,
  type Labelled,
  type PropertyDefinition,
  type PropertyRule,
  type PropertyRuleName,
} from '@oxneer/api';

export interface OptionDraft {
  key: string;
  value: string;
  label: string;
}

export interface RuleDraft {
  key: string;
  type: PropertyRuleName;
  /** What a refusal reads. Empty for the backend's own sentence. */
  message: string;
  min: string;
  max: string;
  regex: string;
  options: OptionDraft[];
}

/** One `namespace:key` of the attribute protocol with its value. */
export interface AttributeDraft {
  key: string;
  name: string;
  value: string;
}

/** What each item of a list is: all of a property but its name, its label and its default. */
export interface ItemDraft {
  dataType: DataTypeName;
  validators: RuleDraft[];
  attributes: AttributeDraft[];
  /** The properties of a group. Empty for any other data type. */
  properties: PropertyDraft[];
}

export interface PropertyDraft extends ItemDraft {
  key: string;
  name: string;
  label: string;
  /** As the backend keeps it: whatever the field of the data type holds. Null for none. */
  defaultValue: unknown;
  /** What each item of a list is. Null for any other data type. */
  items: ItemDraft | null;
}

type CarriedByRule = 'min' | 'max' | 'regex' | 'options';

/** What a rule carries beside its message. A rule not named here carries nothing. */
const CARRIED_BY: Partial<Record<PropertyRuleName, readonly CarriedByRule[]>> = {
  SIZE: ['min', 'max'],
  MIN: ['min'],
  MAX: ['max'],
  REGEX_PATTERN: ['regex'],
  ONE_OF: ['options'],
};

export function carriedBy(type: PropertyRuleName): readonly CarriedByRule[] {
  return CARRIED_BY[type] ?? [];
}

let lastKey = 0;
/** A key no other row of this page has. It never leaves the browser. */
export function newKey(): string {
  lastKey += 1;
  return `k${lastKey}`;
}

export function emptyProperty(): PropertyDraft {
  return { key: newKey(), name: '', label: '', defaultValue: null, items: null, ...emptyItem() };
}

function emptyItem(): ItemDraft {
  return { dataType: 'STRING', validators: [], attributes: [], properties: [] };
}

export function emptyOption(): OptionDraft {
  return { key: newKey(), value: '', label: '' };
}

export function emptyAttribute(): AttributeDraft {
  return { key: newKey(), name: '', value: '' };
}

/** A new rule of the type. A choice starts with one option to fill. */
export function ruleOfType(type: PropertyRuleName): RuleDraft {
  const options = type === 'ONE_OF' ? [emptyOption()] : [];
  return { key: newKey(), type, message: '', min: '', max: '', regex: '', options };
}

/**
 * A name for a field whose label was typed first: the label's words joined, each but the first
 * with a capital ("Size (inches)" → `sizeInches`). Only what a name may hold is kept.
 */
export function nameFromLabel(label: string): string {
  const words = label.match(/[a-zA-Z0-9]+/g) ?? [];
  const joined = words
    .map((word, index) =>
      index === 0 ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
    )
    .join('');
  // A name starts with a letter.
  return joined.replace(/^[0-9]+/, '');
}

// --- Another data type ---------------------------------------------------------------------

/**
 * The property as another data type. Its rules belonged to the old type and go, except that a
 * value is required, which every type but a group can say; so does the default value.
 */
export function propertyWithDataType(draft: PropertyDraft, dataType: DataTypeName): PropertyDraft {
  return {
    ...draft,
    ...itemWithDataType(draft, dataType),
    defaultValue: null,
    items: dataType === 'LIST' ? emptyItem() : null,
  };
}

/** The same for what each item of a list is. */
export function itemWithDataType(item: ItemDraft, dataType: DataTypeName): ItemDraft {
  const isGroup = dataType === 'GROUP';
  return {
    dataType,
    validators: isGroup ? [] : item.validators.filter((rule) => rule.type === 'NOT_NULL'),
    attributes: item.attributes,
    properties: isGroup ? [emptyProperty()] : [],
  };
}

// --- From the backend ----------------------------------------------------------------------

export function draftsOf(definitions: readonly PropertyDefinition[]): PropertyDraft[] {
  return definitions.map(draftOf);
}

function draftOf(definition: PropertyDefinition): PropertyDraft {
  return {
    key: newKey(),
    name: definition.name,
    label: definition.label,
    defaultValue: definition.defaultValue ?? null,
    items: definition.items ? itemDraftOf(definition.items) : null,
    ...itemDraftOf(definition),
  };
}

function itemDraftOf(definition: ItemDefinition): ItemDraft {
  return {
    dataType: nameOf(definition.dataType),
    validators: (definition.validators ?? []).map(ruleDraftOf),
    attributes: Object.entries(definition.attributes ?? {}).map(([name, value]) => ({
      key: newKey(),
      name,
      value,
    })),
    properties: draftsOf(definition.properties ?? []),
  };
}

function ruleDraftOf(rule: PropertyRule): RuleDraft {
  const carried = rule as { min?: number; max?: number; regex?: string; options?: OptionDraft[] };
  return {
    key: newKey(),
    type: nameOf(rule.type),
    message: rule.message ?? '',
    min: textOfNumber(carried.min),
    max: textOfNumber(carried.max),
    regex: carried.regex ?? '',
    options: (carried.options ?? []).map(({ value, label }) => ({ key: newKey(), value, label })),
  };
}

function textOfNumber(value: number | undefined): string {
  return value === undefined || value === null ? '' : String(value);
}

// --- To the backend ------------------------------------------------------------------------

/**
 * The definition the drafts stand for, as an answer writes it: what the previews render, and
 * what `propertyToSend` turns into a request. It converts whatever is typed; whether that can be
 * saved is `draftProblems`' to say.
 */
export function definitionsOf(drafts: readonly PropertyDraft[]): PropertyDefinition[] {
  return drafts.map(definitionOf);
}

function definitionOf(draft: PropertyDraft): PropertyDefinition {
  const hasDefault = draft.defaultValue !== null && draft.defaultValue !== '';
  return {
    name: draft.name.trim(),
    label: draft.label.trim(),
    ...itemDefinitionOf(draft),
    ...(hasDefault && { defaultValue: draft.defaultValue }),
    ...(draft.items && { items: itemDefinitionOf(draft.items) }),
  };
}

function itemDefinitionOf(item: ItemDraft): ItemDefinition {
  return {
    dataType: labelled(item.dataType),
    validators: item.validators.map(ruleOf),
    attributes: attributesOf(item.attributes),
    properties: definitionsOf(item.properties),
  };
}

/** The first attribute of a name counts; one without a name is not saved. */
function attributesOf(drafts: readonly AttributeDraft[]): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const { name, value } of drafts) {
    const key = name.trim();
    if (key && !(key in attributes)) attributes[key] = value;
  }
  return attributes;
}

function ruleOf(draft: RuleDraft): PropertyRule {
  const carries = carriedBy(draft.type);
  const message = draft.message.trim();
  const min = numberOf(draft.min);
  const max = numberOf(draft.max);
  const rule = {
    type: labelled(draft.type),
    ...(message && { message }),
    ...(carries.includes('min') && min !== null && { min }),
    ...(carries.includes('max') && max !== null && { max }),
    ...(carries.includes('regex') && { regex: draft.regex }),
    ...(carries.includes('options') && {
      options: draft.options.map(({ value, label }) => ({
        value: value.trim(),
        label: label.trim(),
      })),
    }),
  };
  // A rule without a message is one the backend writes its own sentence for.
  return rule as unknown as PropertyRule;
}

/**
 * The drafts a form takes from a later read: the ones it shows, where both hold the same fields.
 * A draft read anew has a new key, and a card with a new key begins anew: closed, the cursor out
 * of it. So a read that brings nothing new for the fields (the type's details were saved, and the
 * fields take its new version) leaves them as they are.
 */
export function draftsKeptOver(
  shown: PropertyDraft[] | undefined,
  read: PropertyDraft[],
): PropertyDraft[] {
  if (!shown) return read;
  const holdTheSame = JSON.stringify(definitionsOf(shown)) === JSON.stringify(definitionsOf(read));
  return holdTheSame ? shown : read;
}

/** The number a text stands for, or null when it is empty or no number. */
export function numberOf(typed: string): number | null {
  const text = typed.trim();
  if (text === '') return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

/** An answer writes a name with its label. A draft has no label to give, and nothing reads one. */
function labelled<Name extends string>(name: Name): Labelled<Name> {
  return { [name]: name } as unknown as Labelled<Name>;
}
