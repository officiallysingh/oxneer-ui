/** The values a property can be chosen from, and the way to show them. */
import { kindOf, optionsOf, type PropertyKind, type ValueDefinition } from './definition';
import { parseOptions, type AttrOption } from './values';

export type ChoiceMode =
  'select' | 'radio' | 'segmented' | 'option-pills' | 'multi-pills' | 'checkbox-group';

const CHOICE_MODES: readonly ChoiceMode[] = [
  'select',
  'radio',
  'segmented',
  'option-pills',
  'multi-pills',
  'checkbox-group',
];
const SEVERAL_AT_ONCE: readonly ChoiceMode[] = ['multi-pills', 'checkbox-group'];
/** Only a text or a number is chosen from options; a date or a file never is. */
const KINDS_WITH_CHOICES: readonly PropertyKind[] = ['TEXT', 'WHOLE_NUMBER', 'DECIMAL'];

export interface Choices {
  options: AttrOption[];
  /** The backend checks the value against them (a `ONE_OF` rule), so exactly one is chosen. */
  isRule: boolean;
}

/**
 * The options of a property: those of its `ONE_OF` rule, which the backend holds the value to,
 * or else those the designer wrote into `style:options`, which only the form knows.
 */
export function choicesOf(
  definition: ValueDefinition,
  attrs: Readonly<Record<string, string>>,
): Choices | null {
  if (!KINDS_WITH_CHOICES.includes(kindOf(definition))) return null;
  const ofRule = optionsOf(definition);
  if (ofRule) return { options: ofRule, isRule: true };
  const ofAttribute = parseOptions(attrs['style:options']);
  return ofAttribute ? { options: ofAttribute, isRule: false } : null;
}

/** How the options are shown: as `ui:component` asks, a dropdown otherwise. */
export function choiceModeOf(component: string | undefined, choices: Choices): ChoiceMode {
  const asked = CHOICE_MODES.find((mode) => mode === component);
  if (!asked) return 'select';
  // A rule allows one of its values, never several joined into one text.
  if (choices.isRule && isSeveralAtOnce(asked)) return 'select';
  return asked;
}

export function isSeveralAtOnce(mode: ChoiceMode): boolean {
  return SEVERAL_AT_ONCE.includes(mode);
}
