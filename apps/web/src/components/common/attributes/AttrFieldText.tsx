'use client';

import type { HTMLAttributes } from 'react';
import { Input, Textarea, cn } from '@oxneer/ui';

import { TagInput } from '@/components/common/admin/TagInput';
import { ruleOf } from '@/lib/attributes/definition';
import { colourInputValueOf, textOf } from '@/lib/attributes/form-values';
import { joinMulti, parseList, splitMulti } from '@/lib/attributes/values';

import {
  Adorned,
  TEXTAREA_SIZE_CLASSES,
  VARIANT_CLASSES,
  adornClassOf,
  boxClassOf,
  isLocked,
  namingOf,
  numberOf,
  type AttrControlProps,
} from './AttrFieldParts';

type InputMode = HTMLAttributes<HTMLInputElement>['inputMode'];

const MOST_TAGS = 50;

/** A text: one line, several lines, tags, or a colour, as the designer asks. */
export function AttrFieldText(props: AttrControlProps) {
  const { definition, attrs, value, onChange, id, required, readOnly, disabled } = props;
  const component = attrs['ui:component'];
  const typed = textOf(value);
  const keep = (text: string) => onChange(text === '' ? undefined : text);
  const placeholder = attrs['html:placeholder'];
  const longest =
    numberOf(attrs['html:maxlength']) ??
    numberOf(attrs['html:max']) ??
    ruleOf(definition, 'SIZE')?.max;

  const colours = parseList(attrs['style:color-options']);
  if (colours.length > 0) return <ColourSwatches {...props} colours={colours} onPick={keep} />;

  if (component === 'tag-input') {
    const tags = splitMulti(value);
    if (isLocked(props)) return <Tags tags={tags} />;
    return (
      <TagInput
        value={tags}
        onChange={(next) => keep(joinMulti(next))}
        max={numberOf(attrs['html:max']) ?? MOST_TAGS}
        placeholder={placeholder}
      />
    );
  }

  if (component === 'color') {
    return (
      <Input
        id={id}
        type="color"
        value={colourInputValueOf(typed)}
        disabled={isLocked(props)}
        onChange={(event) => keep(event.target.value)}
        className="h-10 w-16 cursor-pointer p-1"
        {...namingOf(props)}
      />
    );
  }

  if (attrs['ui:multiline'] === 'true' || component === 'textarea') {
    return (
      <Textarea
        id={id}
        value={typed}
        rows={numberOf(attrs['ui:rows']) ?? 3}
        maxLength={longest}
        readOnly={readOnly}
        disabled={disabled}
        required={required}
        placeholder={placeholder}
        onChange={(event) => keep(event.target.value)}
        className={cn(
          'min-h-0 resize-y',
          TEXTAREA_SIZE_CLASSES[attrs['form:size'] ?? 'md'],
          VARIANT_CLASSES[attrs['form:variant'] ?? 'default'],
        )}
        {...namingOf(props)}
      />
    );
  }

  return (
    <Adorned prefix={attrs['form:prefix']} suffix={attrs['form:suffix']}>
      <Input
        id={id}
        type={attrs['html:type'] ?? 'text'}
        inputMode={attrs['html:inputmode'] as InputMode}
        value={typed}
        readOnly={readOnly}
        disabled={disabled}
        required={required}
        autoComplete={attrs['html:autocomplete']}
        pattern={attrs['html:pattern']}
        minLength={numberOf(attrs['html:min'])}
        maxLength={longest}
        placeholder={placeholder}
        onChange={(event) => keep(event.target.value)}
        className={cn(boxClassOf(attrs), adornClassOf(attrs))}
        {...namingOf(props)}
      />
    </Adorned>
  );
}

function ColourSwatches(
  props: AttrControlProps & { colours: string[]; onPick: (colour: string) => void },
) {
  const { colours, onPick } = props;
  const picked = textOf(props.value);
  const naming = namingOf({ ...props, invalid: false });

  return (
    <div role="group" className="flex flex-wrap gap-2 pt-0.5" {...naming}>
      {colours.map((colour) => (
        <button
          key={colour}
          type="button"
          aria-pressed={picked === colour}
          aria-label={colour}
          disabled={isLocked(props)}
          onClick={() => onPick(picked === colour ? '' : colour)}
          className={cn(
            'flex flex-col items-center gap-1 rounded-lg border-2 p-1.5 transition-colors',
            'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
            picked === colour ? 'border-primary' : 'border-transparent hover:border-border',
          )}
        >
          <span
            className="block h-6 w-6 rounded-full border border-border/40"
            style={{ backgroundColor: colour }}
          />
          <span className="text-xs capitalize leading-none text-muted-foreground">{colour}</span>
        </button>
      ))}
    </div>
  );
}

function Tags({ tags }: { tags: string[] }) {
  if (tags.length === 0) return <span className="text-sm text-muted-foreground">—</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <span key={tag} className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-foreground">
          {tag}
        </span>
      ))}
    </div>
  );
}
