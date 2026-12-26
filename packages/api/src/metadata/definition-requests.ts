/**
 * A definition as a request sends it. An answer writes a data type and a rule's type as an
 * object of the name and its label (`{"STRING": "Text"}`); a request sends the name alone.
 *
 * The backend's document has a request form too (`PropertyDefinitionInput`), but it asks for a
 * `message` on every rule and for both bounds of a `SIZE`, and the backend asks for neither: a
 * rule without a sentence gets the backend's own (BF-50-09). So the request is described here,
 * as the backend takes it, and the calls cast to the generated type.
 */
import type {
  DataTypeName,
  ItemDefinition,
  PropertyDefinition,
  PropertyOption,
  PropertyRule,
  PropertyRuleName,
} from '../definitions';
import { nameOf } from '../wire';

/**
 * A rule a value must meet. `message` is what a violation reads; without one the backend writes
 * its own sentence. `SIZE` carries `min` and `max`, `MIN` a `min`, `MAX` a `max`, `REGEX_PATTERN`
 * a `regex` and `ONE_OF` its `options`.
 */
export interface PropertyRuleToSend {
  type: PropertyRuleName;
  message?: string;
  min?: number;
  max?: number;
  regex?: string;
  options?: PropertyOption[];
}

/** What each item of a `LIST` is. Never a `LIST` itself. */
export interface ItemDefinitionToSend {
  dataType: DataTypeName;
  validators?: PropertyRuleToSend[];
  attributes?: Record<string, string>;
  /** The properties of a `GROUP`: at least one, and none for any other data type. */
  properties?: PropertyDefinitionToSend[];
}

/**
 * One property. `name` is the key of its value: it starts with a letter, holds letters, digits,
 * `_` and `-`, and no property beside it has the same. A `LIST` has `items`, nothing else does.
 */
export interface PropertyDefinitionToSend extends ItemDefinitionToSend {
  name: string;
  label: string;
  /** What a new record starts with. Kept as given: the backend never checks it. */
  defaultValue?: unknown;
  items?: ItemDefinitionToSend;
}

/** A property as it was read, in the form a request sends it back. */
export function propertyToSend(definition: PropertyDefinition): PropertyDefinitionToSend {
  const items = definition.items ? itemToSend(definition.items) : undefined;
  return {
    name: definition.name,
    label: definition.label,
    ...itemToSend(definition),
    ...(definition.defaultValue !== undefined &&
      definition.defaultValue !== null && { defaultValue: definition.defaultValue }),
    ...(items && { items }),
  };
}

/** What is empty is left out, as the backend leaves it out of its answers. */
function itemToSend(definition: ItemDefinition): ItemDefinitionToSend {
  const validators = (definition.validators ?? []).map(ruleToSend);
  const attributes = definition.attributes ?? {};
  const properties = (definition.properties ?? []).map(propertyToSend);
  return {
    dataType: nameOf(definition.dataType),
    ...(validators.length > 0 && { validators }),
    ...(Object.keys(attributes).length > 0 && { attributes }),
    ...(properties.length > 0 && { properties }),
  };
}

function ruleToSend(rule: PropertyRule): PropertyRuleToSend {
  const { type, ...carried } = rule;
  return { ...carried, type: nameOf(type) };
}
