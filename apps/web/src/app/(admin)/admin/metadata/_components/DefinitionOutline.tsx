import type { ItemDefinition, PropertyDefinition } from '@oxneer/api';
import { labelOf } from '@oxneer/api';

import { shortTypeLabel } from '../_lib/rule-labels';
import { isGroup, isRequired, itemOf, propertiesOf, rulesOf } from '@/lib/attributes/definition';

interface DefinitionOutlineProps {
  definitions: readonly PropertyDefinition[];
}

/** The fields of a definition, read-only: each with its name and its type, a group's fields under it. */
export function DefinitionOutline({ definitions }: DefinitionOutlineProps) {
  return (
    <ul className="divide-y divide-border rounded-lg border border-border">
      {definitions.map((definition) => (
        <OutlineRow key={definition.name} definition={definition} />
      ))}
    </ul>
  );
}

function OutlineRow({ definition }: { definition: PropertyDefinition }) {
  const item = itemOf(definition);
  const fieldsUnder = isGroup(definition)
    ? propertiesOf(definition)
    : item
      ? propertiesOf(item)
      : [];

  return (
    <li className="px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="min-w-0 break-words text-sm font-medium text-foreground">
          {definition.label}
        </span>
        <span className="font-mono text-xs text-muted-foreground">{definition.name}</span>
        {isRequired(definition) && <span className="text-xs text-warning">Required</span>}
      </div>
      <p className="mt-0.5 text-[13px] text-muted-foreground">{typeSentence(definition, item)}</p>
      {fieldsUnder.length > 0 && (
        <div className="mt-2 border-l-2 border-border pl-3">
          <DefinitionOutline definitions={fieldsUnder} />
        </div>
      )}
    </li>
  );
}

/** "Text · 2 rules", "List of Text", "List of groups", "Group of Properties". */
function typeSentence(definition: PropertyDefinition, item: ItemDefinition | null): string {
  const ruleCount = rulesOf(definition).length;
  const rules = ruleCount === 0 ? '' : ` · ${ruleCount} ${ruleCount === 1 ? 'rule' : 'rules'}`;
  if (!item) return `${shortTypeLabel(labelOf(definition.dataType))}${rules}`;
  const entries = isGroup(item) ? 'groups' : shortTypeLabel(labelOf(item.dataType));
  return `List of ${entries}${rules}`;
}
