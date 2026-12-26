/** The editor's words for a rule and for what it carries. The backend's own are written for a developer. */
import type { DataTypeName, PropertyRuleName } from '@oxneer/api';

const RULE_LABELS: Record<PropertyRuleName, string> = {
  NOT_NULL: 'Required',
  NOT_EMPTY: 'Required, not empty',
  NOT_BLANK: 'Required, not only spaces',
  SIZE: 'Length',
  EMAIL: 'An email address',
  URL: 'A web address',
  REGEX_PATTERN: 'Matches a pattern',
  ONE_OF: 'One of these options',
  MIN: 'At least',
  MAX: 'At most',
  POSITIVE: 'Above zero',
  POSITIVE_OR_ZERO: 'Zero or more',
  NEGATIVE: 'Below zero',
  NEGATIVE_OR_ZERO: 'Zero or less',
  PAST: 'In the past',
  PAST_OR_PRESENT: 'Not in the future',
  FUTURE: 'In the future',
  FUTURE_OR_PRESENT: 'Not in the past',
};

/** A size counts the characters of a text and the entries of a list. */
export function ruleLabel(rule: PropertyRuleName, dataType: DataTypeName): string {
  if (rule === 'SIZE' && dataType === 'LIST') return 'Number of entries';
  return RULE_LABELS[rule] ?? rule;
}

/** What the least and the most of a rule are called. */
export function boundLabels(rule: PropertyRuleName, dataType: DataTypeName) {
  if (rule !== 'SIZE') return { min: 'Smallest value', max: 'Largest value' };
  return dataType === 'LIST'
    ? { min: 'Fewest entries', max: 'Most entries' }
    : { min: 'Fewest characters', max: 'Most characters' };
}

/** The rules that make a value required. */
export const REQUIRING_RULES: readonly PropertyRuleName[] = ['NOT_NULL', 'NOT_EMPTY', 'NOT_BLANK'];

/**
 * The platform's words for a type, without the example or the advice they go on with, for where
 * a type has one line: "Exact Decimal Number, recommended for Money, Tax etc." is "Exact Decimal
 * Number", "Yes/No (True or False)" is "Yes/No".
 */
export function shortTypeLabel(typeLabel: string): string {
  return typeLabel.replace(/\s*(\(|,| - ).*$/, '');
}
