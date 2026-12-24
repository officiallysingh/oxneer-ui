'use client';

import type { ReactNode } from 'react';
import { cn } from '@oxneer/ui';

import { choicesOf } from '@/lib/attributes/choices';
import { dataTypeOf, kindOf, type PropertyKind } from '@/lib/attributes/definition';
import { textOf } from '@/lib/attributes/form-values';
import {
  formatByDataType,
  formatPrice,
  parseList,
  shownTextOf,
  type AttrOption,
} from '@/lib/attributes/values';

import { numberOf } from './AttrFieldParts';
import {
  BadgesLook,
  OptionsLook,
  ProgressLook,
  RatingLook,
  SwatchesLook,
  YesNoLook,
} from './AttrValueLooks';
import { AttrValueFile, IconLook, LinkLook, PicturesLook } from './AttrValueMedia';
import { Affixed, type AttrValueViewProps } from './AttrValueParts';

const PRICE_SIZE: Record<string, string> = {
  sm: 'text-sm font-medium',
  md: 'text-base font-semibold',
  lg: 'text-xl font-semibold',
  xl: 'font-display text-2xl font-semibold',
};

/** The look of a value where `list:display` names none: what its form control suggests, else text. */
function lookWithoutAsking(
  attrs: Readonly<Record<string, string>>,
  kind: PropertyKind,
  options: AttrOption[] | null,
  colours: string[],
): string {
  const component = attrs['ui:component'];
  if (component === 'rating') return 'rating';
  if (component === 'tag-input' || component === 'multi-pills' || component === 'checkbox-group') {
    return 'tags';
  }
  if (component === 'option-pills' && options) return 'options';
  if (colours.length > 0) return 'color-swatch';
  if (kind === 'YES_NO') return 'boolean';
  if (attrs['ui:multiline'] === 'true' || component === 'textarea') return 'multiline';
  return 'text';
}

/** One value that is there, in the look its attributes ask for. */
export function AttrValueScalar({ definition, label, value, attrs }: AttrValueViewProps) {
  const kind = kindOf(definition);
  if (kind === 'FILE') return <AttrValueFile fileId={textOf(value)} />;

  const options = choicesOf(definition, attrs)?.options ?? null;
  const colours = parseList(attrs['style:color-options']);
  const look =
    attrs['list:display'] ||
    attrs['ui:display'] ||
    lookWithoutAsking(attrs, kind, options, colours);

  // An address, coordinates, a date, a length of time read as their data type says, unless the
  // designer asked for a look or a format.
  const ofDataType = formatByDataType(dataTypeOf(definition), value);
  if (ofDataType !== null && look === 'text' && !attrs['list:format']) {
    return (
      <Affixed attrs={attrs}>
        <PlainText>{ofDataType}</PlainText>
      </Affixed>
    );
  }
  if (typeof value === 'object') return <PlainText>{ofDataType ?? '—'}</PlainText>;

  const raw = String(value);
  const shown = { raw, attrs, options, label };

  switch (look) {
    case 'badge':
    case 'pill':
    case 'tags':
      return <BadgesLook {...shown} look={look} value={value} />;
    case 'options':
      if (options) return <OptionsLook options={options} value={value} />;
      break;
    case 'color-swatch':
      return <SwatchesLook {...shown} colours={colours} />;
    case 'image':
    case 'image-grid':
      return <PicturesLook {...shown} several={look === 'image-grid'} value={value} />;
    case 'icon':
      return <IconLook name={raw} />;
    case 'rating':
      return <RatingLook {...shown} />;
    case 'link':
    case 'email':
    case 'phone':
      return <LinkLook {...shown} to={look} />;
    case 'boolean':
      return <YesNoLook {...shown} />;
    case 'progress':
      return <ProgressLook {...shown} />;
    case 'price':
      return (
        <Affixed attrs={attrs}>
          <span
            className={cn(
              'tabular-nums text-foreground',
              PRICE_SIZE[attrs['list:price.size'] ?? 'md'] ?? PRICE_SIZE.md,
            )}
          >
            {formatPrice(raw, {
              currency: attrs['list:price.currency'] ?? 'USD',
              display: attrs['list:price.format'],
              decimals: numberOf(attrs['list:decimals']),
            })}
          </span>
        </Affixed>
      );
    case 'monospace':
      return (
        <Affixed attrs={attrs}>
          <span className="font-mono text-sm text-foreground">
            {shownTextOf(raw, attrs, options)}
          </span>
        </Affixed>
      );
    case 'multiline':
      return (
        <Affixed attrs={attrs}>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
            {shownTextOf(raw, attrs, options)}
          </p>
        </Affixed>
      );
    case 'truncated': {
      const short = shownTextOf(raw, attrs, options, numberOf(attrs['list:truncate']) ?? 80);
      return (
        <Affixed attrs={attrs}>
          <PlainText title={short !== raw ? raw : undefined}>{short}</PlainText>
        </Affixed>
      );
    }
  }

  const text = shownTextOf(raw, attrs, options);
  return (
    <Affixed attrs={attrs}>
      <PlainText title={text.endsWith('…') ? raw : undefined}>{text}</PlainText>
    </Affixed>
  );
}

function PlainText({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <span className="text-sm text-foreground" title={title}>
      {children}
    </span>
  );
}
