/**
 * What the backend would refuse of a definition, said before anything is sent and at the place
 * the backend would name: `properties[1].validators[0].min`. The rules are those of
 * `PropertyDefinition`, `ItemDefinition` and the validators in the backend.
 */
import type { DataTypeName } from '@oxneer/api';

import { KIND_OF_DATA_TYPE } from '@/lib/attributes/definition';

import {
  carriedBy,
  numberOf,
  type ItemDraft,
  type OptionDraft,
  type PropertyDraft,
  type RuleDraft,
} from './property-draft';

/** A place in the form's values, as react-hook-form and zod write it. */
type PlacePath = (string | number)[];

export interface DraftProblem {
  path: PlacePath;
  message: string;
}

const NAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9_-]*$/;
const LABEL_START = /^[\p{L}\p{N}]/u;
const LABEL_MAX = 100;
const WHOLE_NUMBER = /^-?\d+$/;

/** Every problem of the properties, in the order of the screen. `at` is where they are held. */
export function draftProblems(
  drafts: readonly PropertyDraft[],
  at: PlacePath = ['properties'],
): DraftProblem[] {
  const namesSeen = new Set<string>();
  return drafts.flatMap((draft, index) => {
    const place = [...at, index];
    const name = draft.name.trim();
    const isRepeated = name !== '' && namesSeen.has(name);
    namesSeen.add(name);
    return [
      ...nameProblems(name, isRepeated, [...place, 'name']),
      ...labelProblems(draft.label.trim(), [...place, 'label']),
      ...itemProblems(draft, place),
      ...(draft.items ? itemProblems(draft.items, [...place, 'items']) : []),
    ];
  });
}

function nameProblems(name: string, isRepeated: boolean, path: PlacePath): DraftProblem[] {
  if (name === '') return [{ path, message: 'Enter a name' }];
  if (!NAME_PATTERN.test(name)) {
    return [{ path, message: 'Start with a letter, then letters, digits, _ or -' }];
  }
  if (isRepeated) return [{ path, message: 'Another field beside this one has this name' }];
  return [];
}

function labelProblems(label: string, path: PlacePath): DraftProblem[] {
  if (label === '') return [{ path, message: 'Enter a label' }];
  if (!LABEL_START.test(label)) return [{ path, message: 'Start with a letter or a digit' }];
  if (label.length > LABEL_MAX) return [{ path, message: `${LABEL_MAX} characters at most` }];
  return [];
}

/** What a property and a list's item share: the fields of a group and the rules. */
function itemProblems(item: ItemDraft, place: PlacePath): DraftProblem[] {
  const rules = item.validators.flatMap((rule, index) =>
    ruleProblems(rule, item.dataType, [...place, 'validators', index]),
  );
  if (item.dataType !== 'GROUP') return rules;
  if (item.properties.length === 0) {
    return [{ path: [...place, 'properties'], message: 'A group needs at least one field' }];
  }
  return draftProblems(item.properties, [...place, 'properties']);
}

function ruleProblems(rule: RuleDraft, dataType: DataTypeName, place: PlacePath): DraftProblem[] {
  if (rule.type === 'SIZE') return sizeProblems(rule, place);
  if (rule.type === 'ONE_OF') return optionProblems(rule.options, dataType, [...place, 'options']);
  if (rule.type === 'REGEX_PATTERN') return patternProblems(rule.regex, [...place, 'regex']);

  const problems: DraftProblem[] = [];
  for (const bound of ['min', 'max'] as const) {
    if (carriedBy(rule.type).includes(bound) && numberOf(rule[bound]) === null) {
      problems.push({ path: [...place, bound], message: 'Enter a number' });
    }
  }
  return problems;
}

function sizeProblems(rule: RuleDraft, place: PlacePath): DraftProblem[] {
  const least = wholeNumberOf(rule.min);
  const most = wholeNumberOf(rule.max);
  const problems: DraftProblem[] = [];
  if (least === null || least < 0) {
    problems.push({ path: [...place, 'min'], message: 'Enter a whole number, 0 or more' });
  }
  if (most === null || most < (least ?? 0)) {
    problems.push({
      path: [...place, 'max'],
      message: 'Enter a whole number, not below the least',
    });
  }
  return problems;
}

function wholeNumberOf(typed: string): number | null {
  return WHOLE_NUMBER.test(typed.trim()) ? Number(typed) : null;
}

function patternProblems(pattern: string, path: PlacePath): DraftProblem[] {
  if (pattern === '') return [{ path, message: 'Enter a pattern' }];
  try {
    new RegExp(pattern);
    return [];
  } catch {
    // The backend answers a pattern it cannot read with "Malformed request body" and no field.
    return [{ path, message: 'This is not a regular expression' }];
  }
}

function optionProblems(
  options: readonly OptionDraft[],
  dataType: DataTypeName,
  place: PlacePath,
): DraftProblem[] {
  if (options.length === 0) return [{ path: place, message: 'Add at least one option' }];

  const valuesSeen = new Set<string>();
  return options.flatMap((option, index) => {
    const value = option.value.trim();
    const isRepeated = valuesSeen.has(value);
    valuesSeen.add(value);
    const valueProblem = optionValueProblem(value, isRepeated, dataType);
    return [
      ...(valueProblem ? [{ path: [...place, index, 'value'], message: valueProblem }] : []),
      ...(option.label.trim() === ''
        ? [{ path: [...place, index, 'label'], message: 'Enter a label' }]
        : []),
    ];
  });
}

/** The backend keeps an option's value as text and reads it as the property's data type. */
function optionValueProblem(value: string, isRepeated: boolean, dataType: DataTypeName) {
  if (value === '') return 'Enter a value';
  const kind = KIND_OF_DATA_TYPE[dataType];
  if (kind === 'WHOLE_NUMBER' && !WHOLE_NUMBER.test(value)) return 'Enter a whole number';
  if (kind === 'DECIMAL' && numberOf(value) === null) return 'Enter a number';
  if (isRepeated) return 'Another option has this value';
  return null;
}
